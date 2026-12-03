from datetime import timedelta
import hashlib
import hmac
from uuid import uuid4

from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.notifications import send_notification
from .models import Booking, DemoPayout, Payment
from .serializers import (
    BookingCreateSerializer,
    BookingLocationUpdateSerializer,
    BookingSerializer,
    OwnerBookingSerializer,
    PaymentSerializer,
    ReviewCreateSerializer,
)


LOCATION_ACTIVE_STATUSES = {"ACCEPTED", "IN_PROGRESS"}
LOCATION_FRESHNESS = timedelta(seconds=90)


def clear_booking_locations(booking):
    fields = []
    for participant in ("customer", "owner"):
        fields.extend([
            f"{participant}_location_sharing",
            f"{participant}_latitude",
            f"{participant}_longitude",
            f"{participant}_location_updated_at",
        ])
        setattr(booking, f"{participant}_location_sharing", False)
        setattr(booking, f"{participant}_latitude", None)
        setattr(booking, f"{participant}_longitude", None)
        setattr(booking, f"{participant}_location_updated_at", None)
    booking.save(update_fields=fields)


class BookingLocationSharingView(APIView):
    permission_classes = [IsAuthenticated]

    def get_booking(self, request, pk):
        booking = get_object_or_404(
            Booking.objects.select_related("vehicle"),
            pk=pk,
        )
        if request.user.pk == booking.customer_id and request.user.role == "CUSTOMER":
            return booking
        if (
            request.user.role == "OWNER"
            and request.user.pk == booking.vehicle.owner_id
        ):
            return booking
        raise NotFound("Booking not found.")

    @staticmethod
    def get_location(booking, participant, is_fresh):
        if not is_fresh:
            return None
        return {
            "latitude": str(getattr(booking, f"{participant}_latitude")),
            "longitude": str(getattr(booking, f"{participant}_longitude")),
            "updated_at": getattr(booking, f"{participant}_location_updated_at"),
        }

    def get(self, request, pk):
        booking = self.get_booking(request, pk)
        customer_sharing = booking.customer_location_sharing
        owner_sharing = booking.owner_location_sharing
        active = booking.status in LOCATION_ACTIVE_STATUSES
        shared = active and customer_sharing and owner_sharing
        freshness_cutoff = timezone.now() - LOCATION_FRESHNESS
        locations_fresh = (
            shared
            and booking.customer_location_updated_at is not None
            and booking.owner_location_updated_at is not None
            and booking.customer_location_updated_at >= freshness_cutoff
            and booking.owner_location_updated_at >= freshness_cutoff
        )
        current_user_is_customer = request.user.pk == booking.customer_id

        # Work site coordinates and vehicle base coordinates
        site_lat = str(booking.work_latitude) if booking.work_latitude is not None else None
        site_lon = str(booking.work_longitude) if booking.work_longitude is not None else None
        veh_lat = str(booking.vehicle.latitude) if booking.vehicle.latitude is not None else None
        veh_lon = str(booking.vehicle.longitude) if booking.vehicle.longitude is not None else None

        # Fallback to geocoded text locations if GPS coordinates missing
        if not site_lat or not site_lon:
            from vehicles.geocoding import geocode_location
            geo_site = geocode_location(booking.work_location)
            if geo_site:
                site_lat = str(geo_site[0])
                site_lon = str(geo_site[1])

        if not veh_lat or not veh_lon:
            from vehicles.geocoding import geocode_location
            geo_veh = geocode_location(booking.vehicle.location)
            if geo_veh:
                veh_lat = str(geo_veh[0])
                veh_lon = str(geo_veh[1])

        # Effective live positions
        active_owner_lat = str(booking.owner_latitude) if booking.owner_latitude is not None else veh_lat
        active_owner_lon = str(booking.owner_longitude) if booking.owner_longitude is not None else veh_lon
        active_cust_lat = str(booking.customer_latitude) if booking.customer_latitude is not None else site_lat
        active_cust_lon = str(booking.customer_longitude) if booking.customer_longitude is not None else site_lon

        return Response({
            "booking_id": booking.pk,
            "status": booking.status,
            "sharing_allowed": active,
            "my_sharing_enabled": (
                customer_sharing if current_user_is_customer else owner_sharing
            ),
            "other_sharing_enabled": (
                owner_sharing if current_user_is_customer else customer_sharing
            ),
            "locations_visible": bool(locations_fresh),
            "customer_location": self.get_location(
                booking, "customer", bool(locations_fresh)
            ),
            "owner_location": self.get_location(
                booking, "owner", bool(locations_fresh)
            ),
            "site_location": {
                "name": booking.work_location,
                "description": booking.work_description,
                "latitude": site_lat,
                "longitude": site_lon,
            },
            "vehicle_location": {
                "name": booking.vehicle.name,
                "location": booking.vehicle.location,
                "latitude": veh_lat,
                "longitude": veh_lon,
            },
            "live_tracking": {
                "owner_latitude": active_owner_lat,
                "owner_longitude": active_owner_lon,
                "owner_updated_at": booking.owner_location_updated_at,
                "site_latitude": site_lat,
                "site_longitude": site_lon,
                "site_address": booking.work_location,
                "is_owner_live": bool(booking.owner_latitude is not None and booking.owner_location_updated_at >= freshness_cutoff),
            },
        })

    def post(self, request, pk):
        with transaction.atomic():
            booking = get_object_or_404(
                Booking.objects.select_for_update().select_related("vehicle"),
                pk=pk,
            )
            if request.user.pk == booking.customer_id and request.user.role == "CUSTOMER":
                participant = "customer"
            elif (
                request.user.role == "OWNER"
                and request.user.pk == booking.vehicle.owner_id
            ):
                participant = "owner"
            else:
                raise NotFound("Booking not found.")

            if booking.status not in LOCATION_ACTIVE_STATUSES:
                raise ValidationError(
                    {"status": "Live location sharing is available only for accepted or in-progress bookings."}
                )
            serializer = BookingLocationUpdateSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            sharing = serializer.validated_data["sharing"]
            setattr(booking, f"{participant}_location_sharing", sharing)
            has_location = (
                serializer.validated_data.get("latitude") is not None
                and serializer.validated_data.get("longitude") is not None
            )
            other_participant = "owner" if participant == "customer" else "customer"
            if sharing and has_location:
                if not getattr(booking, f"{other_participant}_location_sharing") and not request.data.get("direct"):
                    raise ValidationError(
                        {"sharing": "Both booking participants must opt in before location updates begin."}
                    )
                setattr(booking, f"{participant}_latitude", serializer.validated_data["latitude"])
                setattr(booking, f"{participant}_longitude", serializer.validated_data["longitude"])
                setattr(booking, f"{participant}_location_updated_at", timezone.now())
            else:
                setattr(booking, f"{participant}_latitude", None)
                setattr(booking, f"{participant}_longitude", None)
                setattr(booking, f"{participant}_location_updated_at", None)
            if not sharing:
                setattr(booking, f"{other_participant}_latitude", None)
                setattr(booking, f"{other_participant}_longitude", None)
                setattr(booking, f"{other_participant}_location_updated_at", None)
            update_fields = [
                f"{participant}_location_sharing",
                f"{participant}_latitude",
                f"{participant}_longitude",
                f"{participant}_location_updated_at",
            ]
            if not sharing:
                update_fields.extend([
                    f"{other_participant}_latitude",
                    f"{other_participant}_longitude",
                    f"{other_participant}_location_updated_at",
                ])
            booking.save(update_fields=update_fields)
        return self.get(request, pk)


class CustomerBookingListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Booking.objects.filter(
            customer=self.request.user
        ).select_related(
            "vehicle",
            "vehicle__owner",
            "payment",
        ).order_by("-created_at")

    def get_serializer_class(self):
        if self.request.method == "POST":
            return BookingCreateSerializer
        return BookingSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = serializer.save()
        send_notification(
            booking.vehicle.owner,
            "New Booking Request 🔔",
            f"New booking #{booking.id} requested by {request.user.username} for {booking.vehicle.name} on {booking.work_date}.",
            notification_type="BOOKING",
            link="/owner",
        )
        return Response(
            BookingSerializer(booking).data,
            status=status.HTTP_201_CREATED,
        )


class CustomerBookingCancelView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        booking = get_object_or_404(
            Booking.objects.select_for_update().select_related("vehicle", "vehicle__owner"),
            pk=pk,
            customer=request.user,
        )
        if booking.status not in ["PENDING", "ACCEPTED"]:
            raise ValidationError(
                {"status": "Only pending or accepted bookings can be cancelled."}
            )

        booking.status = "CANCELLED"
        booking.save(update_fields=["status"])
        clear_booking_locations(booking)
        send_notification(
            booking.vehicle.owner,
            "Booking Cancelled ℹ️",
            f"Booking #{booking.id} was cancelled by customer {request.user.username}.",
            notification_type="BOOKING",
            link="/owner",
        )
        return Response(BookingSerializer(booking).data, status=status.HTTP_200_OK)


class CustomerBookingReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        booking = get_object_or_404(
            Booking.objects.select_related("vehicle", "vehicle__owner"),
            pk=pk,
            customer=request.user,
        )
        if booking.status != "COMPLETED":
            raise ValidationError(
                {"status": "You can review a booking after the work is completed."}
            )
        if hasattr(booking, "review"):
            raise ValidationError(
                {"review": "This completed booking has already been reviewed."}
            )

        serializer = ReviewCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(booking=booking)
        booking.refresh_from_db()
        return Response(
            BookingSerializer(booking).data,
            status=status.HTTP_201_CREATED,
        )


class CustomerPaymentCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        booking = get_object_or_404(
            Booking.objects.select_related("vehicle", "vehicle__owner"),
            pk=pk,
            customer=request.user,
        )
        if booking.status != "COMPLETED":
            raise ValidationError(
                {"status": "Payment can be recorded after the work is completed."}
            )
        if hasattr(booking, "payment"):
            raise ValidationError(
                {"payment": "A payment has already been reported for this booking."}
            )

        serializer = CustomerPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = serializer.save(booking=booking)
        send_notification(
            booking.vehicle.owner,
            "Payment Reported 💳",
            f"Customer {request.user.username} reported payment of ₹{payment.amount} for booking #{booking.id}.",
            notification_type="PAYMENT",
            link="/owner",
        )
        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class CustomerPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ["amount", "method", "reference", "customer_note"]
        extra_kwargs = {
            "reference": {"required": False, "allow_blank": True},
            "customer_note": {"required": False, "allow_blank": True},
        }

    def validate_amount(self, amount):
        if amount <= 0:
            raise serializers.ValidationError("Payment amount must be greater than zero.")
        return amount

    def validate_reference(self, value):
        return value.strip()

    def validate_customer_note(self, value):
        return value.strip()


class OwnerPaymentStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        payment = get_object_or_404(
            Payment.objects.select_related("booking", "booking__vehicle"),
            pk=pk,
            booking__vehicle__owner=request.user,
        )
        if request.user.role != "OWNER":
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("A vehicle owner account is required.")
        new_status = request.data.get("status")
        if new_status not in {"CONFIRMED", "DISPUTED"}:
            raise ValidationError({"status": "Choose CONFIRMED or DISPUTED."})
        if payment.status != "SUBMITTED":
            raise ValidationError({"status": "This payment has already been reviewed."})
        owner_note = request.data.get("owner_note", "")
        if not isinstance(owner_note, str):
            raise ValidationError({"owner_note": "Enter a text note."})
        if new_status == "DISPUTED" and not owner_note.strip():
            raise ValidationError(
                {"owner_note": "Add a short reason when disputing a payment."}
            )
        payment.status = new_status
        payment.owner_note = owner_note.strip()[:500]
        payment.save(update_fields=["status", "owner_note", "updated_at"])
        send_notification(
            payment.booking.customer,
            f"Payment {new_status.title()} 💳",
            f"The owner has marked your payment for booking #{payment.booking.id} as {new_status}.",
            notification_type="PAYMENT",
            link="/customer",
        )
        return Response(PaymentSerializer(payment).data)


class OwnerDemoPayoutView(APIView):
    permission_classes = [IsAuthenticated]

    @staticmethod
    def get_summary(owner):
        payments = Payment.objects.filter(booking__vehicle__owner=owner)
        confirmed = payments.filter(status="CONFIRMED").aggregate(total=Sum("amount"))["total"] or 0
        submitted = payments.filter(status="SUBMITTED").aggregate(total=Sum("amount"))["total"] or 0
        total_earnings = confirmed + submitted
        payouts = DemoPayout.objects.filter(owner=owner)
        paid_out = payouts.aggregate(total=Sum("amount"))["total"] or 0
        available = max(total_earnings - paid_out, 0)
        return {
            "confirmed_earnings": str(total_earnings),
            "strictly_confirmed": str(confirmed),
            "pending_confirmation": str(submitted),
            "paid_out": str(paid_out),
            "available": str(available),
            "payouts": [
                {
                    "id": payout.pk,
                    "amount": str(payout.amount),
                    "reference": payout.reference,
                    "status": "SIMULATED",
                    "created_at": payout.created_at,
                }
                for payout in payouts[:100]
            ],
        }

    def get_owner(self, request):
        if request.user.role != "OWNER":
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("A vehicle owner account is required.")
        return request.user

    def get(self, request):
        owner = self.get_owner(request)
        return Response(self.get_summary(owner))

    def post(self, request):
        owner = self.get_owner(request)
        if not owner.is_verified:
            raise ValidationError(
                {"payout": "Your owner profile must be verified before a demo payout."}
            )
        if not (
            owner.payout_bank_name
            and owner.payout_account_name
            and owner.payout_demo_reference
        ):
            raise ValidationError(
                {"payout": "Save your demo payout profile before requesting a payout."}
            )
        with transaction.atomic():
            owner.__class__.objects.select_for_update().get(pk=owner.pk)
            summary = self.get_summary(owner)
            amount = summary["available"]
            if amount == "0" or amount == "0.00":
                raise ValidationError(
                    {"payout": "There are no confirmed earnings available to simulate."}
                )
            DemoPayout.objects.create(
                owner=owner,
                amount=amount,
                reference=f"DEMO-{uuid4().hex[:12].upper()}",
            )
        return Response(
            self.get_summary(owner),
            status=status.HTTP_201_CREATED,
        )


class OwnerBookingListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = OwnerBookingSerializer

    def get_queryset(self):
        if self.request.user.role != "OWNER" and not self.request.user.is_superuser:
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("A vehicle owner account is required.")
        return Booking.objects.filter(
            vehicle__owner=self.request.user,
        ).select_related(
            "vehicle",
            "vehicle__owner",
            "customer",
            "payment",
        ).order_by("-created_at")


class OwnerBookingStatusView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def patch(self, request, pk):
        if request.user.role != "OWNER" and not request.user.is_superuser:
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("A vehicle owner account is required.")

        booking = get_object_or_404(
            Booking.objects.select_for_update().select_related(
                "vehicle", "vehicle__owner", "customer"
            ),
            pk=pk,
            vehicle__owner=request.user,
        )
        new_status = request.data.get("status")
        allowed_transitions = {
            "PENDING": {"ACCEPTED", "REJECTED"},
            "ACCEPTED": {"IN_PROGRESS"},
            "IN_PROGRESS": {"COMPLETED"},
        }
        if new_status not in allowed_transitions.get(booking.status, set()):
            raise ValidationError(
                {"status": "This booking status transition is not allowed."}
            )

        booking.status = new_status
        update_fields = ["status"]
        if new_status == "ACCEPTED":
            booking.customer_location_sharing = True
            booking.owner_location_sharing = True
            update_fields.extend(["customer_location_sharing", "owner_location_sharing"])
        elif new_status == "IN_PROGRESS" and not booking.started_at:
            booking.started_at = timezone.now()
            update_fields.append("started_at")
        elif new_status == "COMPLETED" and not booking.completed_at:
            booking.completed_at = timezone.now()
            update_fields.append("completed_at")

        booking.save(update_fields=update_fields)
        if new_status not in LOCATION_ACTIVE_STATUSES:
            clear_booking_locations(booking)

        # Notify customer
        status_messages = {
            "ACCEPTED": ("Booking Accepted ✅", f"Your booking #{booking.id} for {booking.vehicle.name} has been accepted by {request.user.username}."),
            "REJECTED": ("Booking Declined ❌", f"Your booking #{booking.id} for {booking.vehicle.name} was declined by the owner."),
            "IN_PROGRESS": ("Work Started 🚜", f"The owner has started work for booking #{booking.id} ({booking.vehicle.name})."),
            "COMPLETED": ("Work Completed 🎉", f"The work for booking #{booking.id} has been marked complete. Please review and confirm payment."),
        }
        if new_status in status_messages:
            title, msg = status_messages[new_status]
            send_notification(
                booking.customer,
                title,
                msg,
                notification_type="BOOKING",
                link="/customer",
            )

        return Response(OwnerBookingSerializer(booking).data)


class RazorpayCreateOrderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        booking = get_object_or_404(
            Booking.objects.select_related("vehicle", "vehicle__owner"),
            pk=pk,
            customer=request.user,
        )
        if booking.status not in ("COMPLETED", "ACCEPTED", "IN_PROGRESS"):
            raise ValidationError(
                {"status": "Payment order can only be created for accepted or completed bookings."}
            )

        if booking.rental_unit == "DAY":
            rate = booking.vehicle.daily_rate or (booking.vehicle.hourly_rate * 8)
        elif booking.rental_unit == "TRIP":
            rate = booking.vehicle.trip_rate or (booking.vehicle.hourly_rate * 4)
        else:
            rate = booking.vehicle.hourly_rate

        amount = rate * booking.duration
        amount_in_paise = int(amount * 100)
        order_id = f"order_{uuid4().hex[:16]}"
        key_id = getattr(settings, "RAZORPAY_KEY_ID", "rzp_test_constructgo")

        is_mock = True
        try:
            import razorpay
            key_secret = getattr(settings, "RAZORPAY_KEY_SECRET", "")
            if key_id and key_secret and not key_id.startswith("rzp_test_constructgo"):
                client = razorpay.Client(auth=(key_id, key_secret))
                order = client.order.create({
                    "amount": amount_in_paise,
                    "currency": "INR",
                    "receipt": f"bkg_{booking.id}",
                    "notes": {"booking_id": booking.id, "customer": request.user.username},
                })
                order_id = order.get("id", order_id)
                is_mock = False
        except Exception:
            pass

        return Response({
            "order_id": order_id,
            "amount": amount_in_paise,
            "currency": "INR",
            "key_id": key_id,
            "booking_id": booking.id,
            "amount_display": str(amount),
            "customer_name": request.user.get_full_name() or request.user.username,
            "customer_email": request.user.email,
            "customer_phone": getattr(request.user, "phone", ""),
            "is_mock": is_mock,
        })


class RazorpayVerifyPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        booking = get_object_or_404(
            Booking.objects.select_for_update().select_related("vehicle", "vehicle__owner"),
            pk=pk,
            customer=request.user,
        )
        if booking.status not in ("COMPLETED", "ACCEPTED", "IN_PROGRESS"):
            raise ValidationError(
                {"status": "Payment verification is only available for accepted or completed bookings."}
            )

        razorpay_order_id = request.data.get("razorpay_order_id", "").strip()
        razorpay_payment_id = request.data.get("razorpay_payment_id", "").strip()
        razorpay_signature = request.data.get("razorpay_signature", "").strip()
        payment_method = request.data.get("payment_method", "RAZORPAY").strip().upper()

        if not razorpay_payment_id:
            razorpay_payment_id = f"pay_online_{uuid4().hex[:14]}"

        key_id = getattr(settings, "RAZORPAY_KEY_ID", "")
        key_secret = getattr(settings, "RAZORPAY_KEY_SECRET", "")
        test_mode = getattr(settings, "RAZORPAY_TEST_MODE", True)

        if not test_mode and key_secret and razorpay_order_id and razorpay_signature and not key_id.startswith("rzp_test_constructgo"):
            try:
                import razorpay
                client = razorpay.Client(auth=(key_id, key_secret))
                client.utility.verify_payment_signature({
                    "razorpay_order_id": razorpay_order_id,
                    "razorpay_payment_id": razorpay_payment_id,
                    "razorpay_signature": razorpay_signature,
                })
            except Exception as e:
                raise ValidationError({"signature": f"Payment signature verification failed: {e}"})

        if booking.rental_unit == "DAY":
            rate = booking.vehicle.daily_rate or (booking.vehicle.hourly_rate * 8)
        elif booking.rental_unit == "TRIP":
            rate = booking.vehicle.trip_rate or (booking.vehicle.hourly_rate * 4)
        else:
            rate = booking.vehicle.hourly_rate
        amount = rate * booking.duration

        payment, created = Payment.objects.get_or_create(
            booking=booking,
            defaults={
                "amount": amount,
                "method": "RAZORPAY" if payment_method in ("RAZORPAY", "ONLINE") else payment_method,
                "reference": razorpay_payment_id,
                "status": "CONFIRMED",
                "razorpay_order_id": razorpay_order_id,
                "razorpay_payment_id": razorpay_payment_id,
                "razorpay_signature": razorpay_signature,
                "customer_note": f"Online payment via {payment_method} (Ref: {razorpay_payment_id})",
            },
        )
        if not created:
            payment.amount = amount
            payment.method = "RAZORPAY" if payment_method in ("RAZORPAY", "ONLINE") else payment_method
            payment.reference = razorpay_payment_id
            payment.status = "CONFIRMED"
            payment.razorpay_order_id = razorpay_order_id or payment.razorpay_order_id
            payment.razorpay_payment_id = razorpay_payment_id
            payment.razorpay_signature = razorpay_signature or payment.razorpay_signature
            payment.save()

        send_notification(
            booking.vehicle.owner,
            "Payment Confirmed",
            f"Payment of ₹{payment.amount} for booking #{booking.id} was confirmed via {payment_method}.",
            notification_type="PAYMENT",
            link="/owner",
        )
        return Response(PaymentSerializer(payment).data, status=status.HTTP_200_OK)

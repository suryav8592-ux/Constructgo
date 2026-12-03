from datetime import datetime, timedelta

from django.utils import timezone
from rest_framework import serializers

from .models import Booking, Payment, Review
from vehicles.models import Vehicle
from vehicles.photo_urls import get_vehicle_photo_url


class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = ["rating", "comment", "created_at"]
        read_only_fields = ["created_at"]

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


class PaymentSerializer(serializers.ModelSerializer):
    method_label = serializers.CharField(source="get_method_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "amount",
            "method",
            "method_label",
            "reference",
            "customer_note",
            "owner_note",
            "status",
            "status_label",
            "razorpay_order_id",
            "razorpay_payment_id",
            "reported_at",
            "updated_at",
        ]
        read_only_fields = fields


class BookingSerializer(serializers.ModelSerializer):
    vehicle_name = serializers.CharField(source="vehicle.name", read_only=True)
    vehicle_category = serializers.CharField(source="vehicle.category", read_only=True)
    vehicle_photo_url = serializers.SerializerMethodField()
    owner_name = serializers.SerializerMethodField()
    owner_email = serializers.EmailField(source="vehicle.owner.email", read_only=True)
    owner_phone = serializers.CharField(source="vehicle.owner.phone", read_only=True)
    estimated_total = serializers.SerializerMethodField()
    payment_status = serializers.SerializerMethodField()
    final_amount = serializers.SerializerMethodField()
    estimated_amount = serializers.SerializerMethodField()
    review = serializers.SerializerMethodField()
    payment = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            "id",
            "vehicle",
            "vehicle_name",
            "vehicle_category",
            "vehicle_photo_url",
            "owner_name",
            "owner_email",
            "owner_phone",
            "work_location",
            "work_description",
            "work_latitude",
            "work_longitude",
            "work_date",
            "start_time",
            "duration",
            "rental_unit",
            "status",
            "estimated_total",
            "payment_status",
            "final_amount",
            "estimated_amount",
            "started_at",
            "completed_at",
            "review",
            "payment",
            "created_at",
        ]
        read_only_fields = ["status", "started_at", "completed_at", "created_at"]

    def get_payment_status(self, booking):
        try:
            return booking.payment.status
        except (Payment.DoesNotExist, AttributeError):
            return "PENDING"

    def get_final_amount(self, booking):
        try:
            return str(booking.payment.amount)
        except (Payment.DoesNotExist, AttributeError):
            return str(self.get_estimated_total(booking))

    def get_estimated_amount(self, booking):
        return str(self.get_estimated_total(booking))

    def get_owner_name(self, booking):
        owner = booking.vehicle.owner
        return owner.get_full_name() or owner.username

    def get_vehicle_photo_url(self, booking):
        return get_vehicle_photo_url(
            booking.vehicle,
            self.context.get("request"),
        )

    def get_estimated_total(self, booking):
        if booking.rental_unit == "DAY":
            rate = booking.vehicle.daily_rate or booking.vehicle.hourly_rate * 8
        elif booking.rental_unit == "TRIP":
            rate = booking.vehicle.trip_rate or booking.vehicle.hourly_rate
        else:
            rate = booking.vehicle.hourly_rate
        return rate * booking.duration

    def get_review(self, booking):
        try:
            review = booking.review
        except Review.DoesNotExist:
            return None
        return ReviewSerializer(review).data

    def get_payment(self, booking):
        try:
            payment = booking.payment
        except Payment.DoesNotExist:
            return None
        return PaymentSerializer(payment).data


class BookingCreateSerializer(serializers.ModelSerializer):
    duration = serializers.IntegerField(min_value=1, max_value=90, write_only=True)
    rental_unit = serializers.ChoiceField(choices=Booking.RENTAL_UNIT_CHOICES)
    work_latitude = serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        min_value=-90,
        max_value=90,
        required=False,
        allow_null=True,
    )
    work_longitude = serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        min_value=-180,
        max_value=180,
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Booking
        fields = [
            "vehicle",
            "work_location",
            "work_description",
            "work_latitude",
            "work_longitude",
            "work_date",
            "start_time",
            "duration",
            "rental_unit",
        ]
        extra_kwargs = {
            "work_description": {"required": False, "allow_blank": True},
        }

    def validate_vehicle(self, vehicle):
        if not vehicle.available or not vehicle.approved or not vehicle.owner.is_active:
            raise serializers.ValidationError(
                "This vehicle is not currently available for booking."
            )
        return vehicle

    def validate_work_date(self, work_date):
        if work_date < timezone.localdate():
            raise serializers.ValidationError("Choose today or a future date.")
        return work_date

    def validate(self, attrs):
        request = self.context["request"]
        if request.user.role != "CUSTOMER" and not request.user.is_superuser:
            raise serializers.ValidationError(
                "Only customer accounts can request bookings."
            )

        vehicle = attrs["vehicle"]
        if (attrs.get("work_latitude") is None) != (
            attrs.get("work_longitude") is None
        ):
            raise serializers.ValidationError({
                "work_location": "Provide both work-site coordinates or neither."
            })

        start = datetime.combine(attrs["work_date"], attrs["start_time"])
        duration_hours = attrs["duration"] * (
            24 if attrs["rental_unit"] == "DAY" else 1
        )
        end = start + timedelta(hours=duration_hours)
        active_bookings = Booking.objects.filter(
            vehicle=vehicle,
            status__in=["PENDING", "ACCEPTED", "IN_PROGRESS"],
            work_date__gte=start.date() - timedelta(days=90),
            work_date__lte=end.date(),
        )

        for booking in active_bookings:
            booking_start = datetime.combine(booking.work_date, booking.start_time)
            booking_duration = booking.duration * (
                24 if booking.rental_unit == "DAY" else 1
            )
            booking_end = booking_start + timedelta(hours=booking_duration)
            if start < booking_end and booking_start < end:
                raise serializers.ValidationError(
                    {"work_date": "This vehicle already has a booking at that time."}
                )

        return attrs

    def create(self, validated_data):
        validated_data["customer"] = self.context["request"].user
        if not validated_data.get("work_latitude") or not validated_data.get("work_longitude"):
            from vehicles.geocoding import geocode_location
            work_text = validated_data.get("work_location", "")
            geo = geocode_location(work_text)
            if geo:
                validated_data["work_latitude"] = geo[0]
                validated_data["work_longitude"] = geo[1]
        return super().create(validated_data)


class BookingLocationUpdateSerializer(serializers.Serializer):
    sharing = serializers.BooleanField()
    latitude = serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        min_value=-90,
        max_value=90,
        required=False,
        allow_null=True,
    )
    longitude = serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        min_value=-180,
        max_value=180,
        required=False,
        allow_null=True,
    )

    def validate(self, attrs):
        has_latitude = attrs.get("latitude") is not None
        has_longitude = attrs.get("longitude") is not None
        if has_latitude != has_longitude:
            raise serializers.ValidationError(
                {"location": "Provide both GPS coordinates or neither."}
            )
        return attrs


class ReviewCreateSerializer(ReviewSerializer):
    class Meta(ReviewSerializer.Meta):
        fields = ["rating", "comment"]


class OwnerBookingSerializer(BookingSerializer):
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.EmailField(source="customer.email", read_only=True)

    class Meta(BookingSerializer.Meta):
        fields = BookingSerializer.Meta.fields + ["customer_name", "customer_email"]

    def get_customer_name(self, booking):
        customer = booking.customer
        return customer.get_full_name() or customer.username

import re
from pathlib import Path

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.http import FileResponse
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from bookings.models import Booking, Payment, Report
from bookings.serializers import OwnerBookingSerializer
from vehicles.models import Vehicle, VehicleCategory
from vehicles.serializers import VehicleSerializer
from .notifications import send_notification


User = get_user_model()


class IsSuperuser(IsAuthenticated):
    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.is_superuser


class AdminOverviewView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        users = User.objects.filter(is_superuser=False)
        recent_activity = []
        for user in users.order_by("-date_joined")[:8]:
            recent_activity.append({
                "id": f"user-{user.pk}",
                "type": "account",
                "title": f"{user.get_full_name() or user.username} joined",
                "detail": f"{user.get_role_display()} account",
                "created_at": user.date_joined.isoformat(),
            })
        for vehicle in Vehicle.objects.select_related("owner").order_by("-created_at")[:8]:
            recent_activity.append({
                "id": f"vehicle-{vehicle.pk}",
                "type": "listing",
                "title": f"{vehicle.name} listing submitted",
                "detail": vehicle.owner.username,
                "created_at": vehicle.created_at.isoformat(),
            })
        for booking in Booking.objects.select_related("customer", "vehicle").order_by("-created_at")[:8]:
            recent_activity.append({
                "id": f"booking-{booking.pk}",
                "type": "booking",
                "title": f"Booking #{booking.pk} · {booking.status.replace('_', ' ').title()}",
                "detail": f"{booking.customer.username} · {booking.vehicle.name}",
                "created_at": booking.created_at.isoformat(),
            })
        for report in Report.objects.select_related("reporter").order_by("-created_at")[:8]:
            recent_activity.append({
                "id": f"report-{report.pk}",
                "type": "report",
                "title": f"Report received: {report.subject}",
                "detail": f"{report.reporter.username} · {report.status.replace('_', ' ').title()}",
                "created_at": report.created_at.isoformat(),
            })
        recent_activity.sort(key=lambda activity: activity["created_at"], reverse=True)

        return Response({
            "customers": users.filter(role=User.Role.CUSTOMER).count(),
            "owners": users.filter(role=User.Role.OWNER).count(),
            "unverified_accounts": users.filter(is_verified=False).count(),
            "vehicles": Vehicle.objects.count(),
            "pending_listings": Vehicle.objects.filter(
                approved=False,
                rejected=False,
            ).count(),
            "rejected_listings": Vehicle.objects.filter(rejected=True).count(),
            "bookings": Booking.objects.count(),
            "active_bookings": Booking.objects.filter(
                status__in=["PENDING", "ACCEPTED", "IN_PROGRESS"]
            ).count(),
            "payments_reported": Payment.objects.count(),
            "payments_pending_confirmation": Payment.objects.filter(
                status="SUBMITTED"
            ).count(),
            "open_reports": Report.objects.exclude(status="RESOLVED").count(),
            "recent_activity": recent_activity[:20],
        })


class AdminUserListView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        queryset = User.objects.filter(is_superuser=False).annotate(
            vehicle_count=Count("vehicles", distinct=True),
            booking_count=Count(
                "customer_bookings",
                distinct=True,
            ),
        ).order_by("-date_joined")
        role = request.query_params.get("role")
        search = request.query_params.get("search", "").strip()
        verification = request.query_params.get("verified")
        if role in (User.Role.CUSTOMER, User.Role.OWNER):
            queryset = queryset.filter(role=role)
        if verification in ("true", "false"):
            queryset = queryset.filter(is_verified=verification == "true")
        if search:
            queryset = queryset.filter(
                Q(username__icontains=search)
                | Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(business_name__icontains=search)
            )
        return Response([self.serialize(user) for user in queryset[:250]])

    @staticmethod
    def serialize(user):
        return {
            "id": user.pk,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "role": user.role,
            "phone": user.phone,
            "business_name": user.business_name,
            "service_area": user.service_area,
            "is_verified": user.is_verified,
            "verification_status": getattr(user, "verification_status", "APPROVED" if user.is_verified else "PENDING"),
            "rejection_reason": getattr(user, "rejection_reason", ""),
            "is_active": user.is_active,
            "date_joined": user.date_joined,
            "vehicle_count": (
                user.vehicle_count
                if hasattr(user, "vehicle_count")
                else user.vehicles.count()
            ),
            "booking_count": (
                user.booking_count
                if hasattr(user, "booking_count")
                else user.customer_bookings.count()
            ),
        }


class AdminUserDetailView(APIView):
    permission_classes = [IsSuperuser]

    def patch(self, request, pk):
        user = User.objects.filter(pk=pk, is_superuser=False).first()
        if not user:
            raise NotFound("Customer or owner account not found.")
        changed_fields = []
        old_status = user.verification_status

        if "verification_status" in request.data:
            v_status = request.data["verification_status"]
            if v_status not in ("PENDING", "APPROVED", "REJECTED", "SUSPENDED"):
                raise ValidationError({"verification_status": "Invalid verification status."})
            user.verification_status = v_status
            user.is_verified = (v_status == "APPROVED")
            changed_fields.extend(["verification_status", "is_verified"])

        if "rejection_reason" in request.data:
            user.rejection_reason = str(request.data["rejection_reason"]).strip()
            changed_fields.append("rejection_reason")

        for field in ("is_verified", "is_active"):
            if field in request.data and field not in changed_fields:
                value = request.data[field]
                if not isinstance(value, bool):
                    raise ValidationError({field: "Must be true or false."})
                setattr(user, field, value)
                if field == "is_verified":
                    user.verification_status = "APPROVED" if value else "PENDING"
                    changed_fields.append("verification_status")
                changed_fields.append(field)

        if not changed_fields:
            raise ValidationError("Provide verification_status, rejection_reason, is_verified, or is_active.")

        user.save(update_fields=list(set(changed_fields)))

        # Trigger notification if status changed
        if user.verification_status != old_status:
            if user.verification_status == "APPROVED":
                send_notification(
                    user,
                    "Owner Account Approved! 🎉",
                    "Your vehicle owner profile has been approved by the platform administrator. You can now activate vehicle listings and accept booking requests.",
                    notification_type="VERIFICATION",
                    link="/owner",
                )
            elif user.verification_status == "REJECTED":
                reason = user.rejection_reason or "Profile details require review."
                send_notification(
                    user,
                    "Owner Verification Update",
                    f"Your vehicle owner verification was rejected. Reason: {reason}",
                    notification_type="VERIFICATION",
                    link="/owner",
                )
            elif user.verification_status == "SUSPENDED":
                send_notification(
                    user,
                    "Account Suspended",
                    "Your account has been temporarily suspended by administrator moderation. Please contact platform support.",
                    notification_type="VERIFICATION",
                    link="/reports",
                )

        return Response(AdminUserListView.serialize(user))


class AdminVehicleListView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        queryset = Vehicle.objects.select_related("owner").order_by("-created_at")
        status_filter = request.query_params.get("status")
        if status_filter == "pending":
            queryset = queryset.filter(approved=False)
        elif status_filter == "approved":
            queryset = queryset.filter(approved=True)
        return Response([
            {
                **VehicleSerializer(vehicle, context={"request": request}).data,
                "owner_email": vehicle.owner.email,
                "owner_verified": vehicle.owner.is_verified,
                "has_document": bool(vehicle.document),
            }
            for vehicle in queryset[:250]
        ])


class AdminVehicleDetailView(APIView):
    permission_classes = [IsSuperuser]

    def patch(self, request, pk):
        vehicle = Vehicle.objects.filter(pk=pk).first()
        if not vehicle:
            raise NotFound("Vehicle listing not found.")
        if request.data.get("approved") is True and request.data.get("rejected") is True:
            raise ValidationError("A listing cannot be approved and rejected at the same time.")
        if request.data.get("approved") is True and not vehicle.owner.is_verified:
            raise ValidationError(
                {"approved": "Verify the vehicle owner before approving this listing."}
            )
        changed_fields = []
        if "rejection_reason" in request.data:
            vehicle.rejection_reason = str(request.data["rejection_reason"]).strip()
            changed_fields.append("rejection_reason")

        for field in ("approved", "available", "rejected"):
            if field in request.data:
                value = request.data[field]
                if not isinstance(value, bool):
                    raise ValidationError({field: "Must be true or false."})
                setattr(vehicle, field, value)
                changed_fields.append(field)
        if request.data.get("approved") is True:
            vehicle.approved = True
            vehicle.rejected = False
            vehicle.verification_status = "APPROVED"
            if "approved" not in changed_fields:
                changed_fields.append("approved")
            if "rejected" not in changed_fields:
                changed_fields.append("rejected")
            if "verification_status" not in changed_fields:
                changed_fields.append("verification_status")
            send_notification(
                vehicle.owner,
                f"Listing Approved: {vehicle.name}",
                f"Your listing '{vehicle.name}' has been verified and approved. It is now active for customers within 50 km.",
                notification_type="LISTING",
                link="/owner",
            )
        elif request.data.get("approved") is False:
            vehicle.approved = False
            vehicle.verification_status = "PENDING"
            if "approved" not in changed_fields:
                changed_fields.append("approved")
            if "verification_status" not in changed_fields:
                changed_fields.append("verification_status")

        if request.data.get("rejected") is True:
            vehicle.approved = False
            vehicle.rejected = True
            vehicle.verification_status = "REJECTED"
            if "approved" not in changed_fields:
                changed_fields.append("approved")
            if "rejected" not in changed_fields:
                changed_fields.append("rejected")
            if "verification_status" not in changed_fields:
                changed_fields.append("verification_status")
            reason_text = vehicle.rejection_reason or "Review equipment specifications and documents."
            send_notification(
                vehicle.owner,
                f"Listing Rejected: {vehicle.name}",
                f"Your listing '{vehicle.name}' was not approved. Reason: {reason_text}",
                notification_type="LISTING",
                link="/owner",
            )
        elif request.data.get("rejected") is False:
            vehicle.rejected = False
            vehicle.verification_status = "PENDING"
            if "rejected" not in changed_fields:
                changed_fields.append("rejected")
            if "verification_status" not in changed_fields:
                changed_fields.append("verification_status")

        if not changed_fields:
            raise ValidationError("Provide approved, rejected, or available.")
        vehicle.save(update_fields=list(set(changed_fields)))
        return Response({
            **VehicleSerializer(vehicle, context={"request": request}).data,
            "owner_verified": vehicle.owner.is_verified,
            "has_document": bool(vehicle.document),
            "rejection_reason": vehicle.rejection_reason,
            "verification_status": vehicle.verification_status,
        })


class AdminVehicleDocumentView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request, pk):
        vehicle = Vehicle.objects.filter(pk=pk).first()
        if not vehicle or not vehicle.document:
            raise NotFound("No vehicle ownership document is attached.")
        response = FileResponse(
            vehicle.document.open("rb"),
            as_attachment=True,
            filename=Path(vehicle.document.name).name,
            content_type="application/octet-stream",
        )
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


class AdminCategoryListView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        categories = VehicleCategory.objects.order_by("name")
        return Response([self.serialize(category) for category in categories])

    def post(self, request):
        name = request.data.get("name", "")
        if not isinstance(name, str):
            raise ValidationError({"name": "Enter a category name."})
        name = name.strip()
        if not name or len(name) > 80:
            raise ValidationError({"name": "Enter a category name (up to 80 characters)."})
        value = re.sub(r"[^A-Z0-9]+", "_", name.upper()).strip("_")[:40]
        if not value:
            raise ValidationError({"name": "The category name must contain letters or numbers."})
        if VehicleCategory.objects.filter(name__iexact=name).exists():
            raise ValidationError({"name": "This category already exists."})
        if VehicleCategory.objects.filter(value=value).exists():
            raise ValidationError({"name": "A category with this normalized name already exists."})
        category = VehicleCategory.objects.create(name=name, value=value)
        return Response(self.serialize(category), status=status.HTTP_201_CREATED)

    @staticmethod
    def serialize(category):
        return {
            "id": category.pk,
            "name": category.name,
            "value": category.value,
            "is_active": category.is_active,
            "vehicle_count": Vehicle.objects.filter(category=category.value).count(),
        }


class AdminCategoryDetailView(APIView):
    permission_classes = [IsSuperuser]

    def patch(self, request, pk):
        category = VehicleCategory.objects.filter(pk=pk).first()
        if not category:
            raise NotFound("Category not found.")
        if "name" in request.data:
            name = request.data["name"]
            if not isinstance(name, str):
                raise ValidationError({"name": "Enter a category name."})
            name = name.strip()
            if not name or len(name) > 80:
                raise ValidationError({"name": "Enter a category name (up to 80 characters)."})
            if VehicleCategory.objects.filter(name__iexact=name).exclude(pk=pk).exists():
                raise ValidationError({"name": "This category already exists."})
            category.name = name
        if "is_active" in request.data:
            if not isinstance(request.data["is_active"], bool):
                raise ValidationError({"is_active": "Must be true or false."})
            category.is_active = request.data["is_active"]
        category.save()
        return Response(AdminCategoryListView.serialize(category))

    def delete(self, request, pk):
        category = VehicleCategory.objects.filter(pk=pk).first()
        if not category:
            raise NotFound("Category not found.")
        if Vehicle.objects.filter(category=category.value).exists():
            raise ValidationError(
                {"category": "This category is used by listings. Deactivate it instead."}
            )
        category.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminBookingListView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        queryset = Booking.objects.select_related(
            "vehicle", "vehicle__owner", "customer", "payment"
        ).order_by("-created_at")
        status_filter = request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return Response(OwnerBookingSerializer(
            queryset[:250], many=True, context={"request": request}
        ).data)


class AdminPaymentListView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        queryset = Payment.objects.select_related(
            "booking",
            "booking__customer",
            "booking__vehicle",
            "booking__vehicle__owner",
        ).order_by("-reported_at")
        status_filter = request.query_params.get("status")
        if status_filter in dict(Payment.STATUS_CHOICES):
            queryset = queryset.filter(status=status_filter)
        return Response([
            {
                "id": payment.pk,
                "booking_id": payment.booking_id,
                "customer": payment.booking.customer.get_full_name()
                or payment.booking.customer.username,
                "customer_email": payment.booking.customer.email,
                "owner": payment.booking.vehicle.owner.get_full_name()
                or payment.booking.vehicle.owner.username,
                "owner_email": payment.booking.vehicle.owner.email,
                "vehicle": payment.booking.vehicle.name,
                "work_date": payment.booking.work_date,
                "amount": payment.amount,
                "method": payment.method,
                "method_label": payment.get_method_display(),
                "reference": payment.reference,
                "customer_note": payment.customer_note,
                "owner_note": payment.owner_note,
                "status": payment.status,
                "status_label": payment.get_status_display(),
                "reported_at": payment.reported_at,
                "updated_at": payment.updated_at,
            }
            for payment in queryset[:500]
        ])


class CreateReportView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.is_superuser:
            raise PermissionDenied("Platform reports must be submitted by a customer or owner.")
        subject = request.data.get("subject", "")
        description = request.data.get("description", "")
        if not isinstance(subject, str) or not isinstance(description, str):
            raise ValidationError("Subject and description must be text.")
        subject = subject.strip()
        description = description.strip()
        if not subject or len(subject) > 160:
            raise ValidationError({"subject": "Enter a subject (up to 160 characters)."})
        if not description:
            raise ValidationError({"description": "Describe the issue you are reporting."})
        booking = None
        booking_id = request.data.get("booking")
        if booking_id:
            booking = Booking.objects.filter(pk=booking_id).first()
            if not booking or (
                booking.customer_id != request.user.pk
                and booking.vehicle.owner_id != request.user.pk
            ):
                raise NotFound("Booking not found.")
        report = Report.objects.create(
            reporter=request.user,
            booking=booking,
            subject=subject,
            description=description,
        )
        return Response(AdminReportListView.serialize(report), status=status.HTTP_201_CREATED)


class AdminReportListView(APIView):
    permission_classes = [IsSuperuser]

    @staticmethod
    def serialize(report):
        return {
            "id": report.pk,
            "reporter": report.reporter.get_full_name() or report.reporter.username,
            "reporter_email": report.reporter.email,
            "reporter_role": report.reporter.role,
            "booking": report.booking_id,
            "subject": report.subject,
            "description": report.description,
            "status": report.status,
            "created_at": report.created_at,
            "updated_at": report.updated_at,
        }

    def get(self, request):
        queryset = Report.objects.select_related("reporter", "booking").all()
        status_filter = request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return Response([self.serialize(report) for report in queryset[:250]])

    def patch(self, request, pk):
        report = Report.objects.filter(pk=pk).first()
        if not report:
            raise NotFound("Report not found.")
        new_status = request.data.get("status")
        if new_status not in dict(Report.STATUS_CHOICES):
            raise ValidationError({"status": "Choose OPEN, IN_REVIEW, or RESOLVED."})
        report.status = new_status
        report.save(update_fields=["status", "updated_at"])
        return Response(self.serialize(report))

import re

from rest_framework import serializers

from .models import Notification, User


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id",
            "title",
            "message",
            "notification_type",
            "link",
            "is_read",
            "created_at",
        ]
        read_only_fields = fields


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password", "role"]
        extra_kwargs = {"role": {"required": False}}

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "This email is already registered."
            )
        return value

    def validate_role(self, value):
        if value not in (User.Role.CUSTOMER, User.Role.OWNER):
            raise serializers.ValidationError("Choose a valid account type.")
        return value

    def create(self, validated_data):
        role = validated_data.get("role", User.Role.CUSTOMER)
        verification_status = (
            User.VerificationStatus.APPROVED
            if role == User.Role.CUSTOMER
            else User.VerificationStatus.PENDING
        )
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
            role=role,
            verification_status=verification_status,
            is_verified=(verification_status == User.VerificationStatus.APPROVED),
        )


class ProfileSerializer(serializers.ModelSerializer):
    unread_notifications_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "verification_status",
            "rejection_reason",
            "phone",
            "business_name",
            "service_area",
            "payout_bank_name",
            "payout_account_name",
            "payout_demo_reference",
            "customer_bank_name",
            "customer_account_name",
            "customer_demo_reference",
            "is_verified",
            "is_superuser",
            "unread_notifications_count",
        ]
        read_only_fields = [
            "id",
            "username",
            "role",
            "verification_status",
            "rejection_reason",
            "is_verified",
            "is_superuser",
            "unread_notifications_count",
        ]

    def get_unread_notifications_count(self, user):
        return user.notifications.filter(is_read=False).count()

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if instance.role == User.Role.OWNER:
            for field in (
                "customer_bank_name",
                "customer_account_name",
                "customer_demo_reference",
            ):
                data.pop(field, None)
        else:
            for field in (
                "business_name",
                "service_area",
                "payout_bank_name",
                "payout_account_name",
                "payout_demo_reference",
            ):
                data.pop(field, None)
        return data

    def validate(self, attrs):
        if self.instance.role == User.Role.OWNER:
            attrs.pop("customer_bank_name", None)
            attrs.pop("customer_account_name", None)
            attrs.pop("customer_demo_reference", None)
        else:
            attrs.pop("business_name", None)
            attrs.pop("service_area", None)
            attrs.pop("payout_bank_name", None)
            attrs.pop("payout_account_name", None)
            attrs.pop("payout_demo_reference", None)

        for field in ("payout_demo_reference", "customer_demo_reference"):
            if field not in attrs:
                continue
            reference = attrs[field].strip().upper()
            if reference and not re.fullmatch(r"DEMO-[A-Z0-9-]{1,35}", reference):
                raise serializers.ValidationError({
                    field: (
                        "Use a demo reference beginning with DEMO-. "
                        "Do not enter a real bank account number."
                    )
                })
            if len(re.sub(r"\D", "", reference)) >= 8:
                raise serializers.ValidationError({
                    field: "Demo references cannot contain a bank account number."
                })
            attrs[field] = reference

        for field in (
            "payout_bank_name",
            "payout_account_name",
            "customer_bank_name",
            "customer_account_name",
        ):
            value = attrs.get(field)
            if value and len(re.sub(r"\D", "", value)) >= 8:
                raise serializers.ValidationError({
                    field: "Do not enter a bank account number in this field."
                })
        return attrs

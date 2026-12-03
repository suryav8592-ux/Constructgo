from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    id = models.BigAutoField(
        auto_created=True,
        primary_key=True,
        serialize=False,
        verbose_name="ID",
    )

    class Role(models.TextChoices):
        CUSTOMER = "CUSTOMER", "Customer"
        OWNER = "OWNER", "Vehicle Owner"
        ADMIN = "ADMIN", "Administrator"

    class VerificationStatus(models.TextChoices):
        PENDING = "PENDING", "Pending Verification"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        SUSPENDED = "SUSPENDED", "Suspended"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.CUSTOMER,
    )
    verification_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING,
    )
    rejection_reason = models.TextField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    business_name = models.CharField(max_length=150, blank=True)
    service_area = models.CharField(max_length=200, blank=True)
    payout_bank_name = models.CharField(max_length=100, blank=True)
    payout_account_name = models.CharField(max_length=100, blank=True)
    payout_demo_reference = models.CharField(max_length=40, blank=True)
    customer_bank_name = models.CharField(max_length=100, blank=True)
    customer_account_name = models.CharField(max_length=100, blank=True)
    customer_demo_reference = models.CharField(max_length=40, blank=True)
    is_verified = models.BooleanField(default=False)

    def save(self, *args, **kwargs):
        # Keep is_verified synchronized with verification_status
        if self.is_superuser:
            self.is_verified = True
            self.verification_status = self.VerificationStatus.APPROVED
        elif self.verification_status == self.VerificationStatus.APPROVED:
            self.is_verified = True
        elif self.is_verified:
            self.verification_status = self.VerificationStatus.APPROVED
        elif self.verification_status in (
            self.VerificationStatus.REJECTED,
            self.VerificationStatus.SUSPENDED,
            self.VerificationStatus.PENDING,
        ):
            self.is_verified = False
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.username} ({self.role})"


class Notification(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    title = models.CharField(max_length=150)
    message = models.TextField()
    notification_type = models.CharField(max_length=40, default="GENERAL")
    link = models.CharField(max_length=200, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Notification for {self.user.username}: {self.title}"

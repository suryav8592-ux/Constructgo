from django.conf import settings
from django.db import models
from .storage import PrivateVehicleDocumentStorage


class Vehicle(models.Model):
    id = models.BigAutoField(
        auto_created=True,
        primary_key=True,
        serialize=False,
        verbose_name="ID",
    )

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="vehicles",
    )
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=40)
    registration_number = models.CharField(max_length=50, blank=True)
    description = models.TextField(blank=True)
    location = models.CharField(max_length=200)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    hourly_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )
    daily_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )
    trip_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )
    photo_url = models.URLField(blank=True)
    photo = models.FileField(upload_to="vehicles/photos/", blank=True)
    document = models.FileField(
        upload_to="vehicles/documents/",
        storage=PrivateVehicleDocumentStorage(),
        blank=True,
    )
    available = models.BooleanField(default=True)
    approved = models.BooleanField(default=False)
    rejected = models.BooleanField(default=False)
    verification_status = models.CharField(
        max_length=20,
        choices=[
            ("PENDING", "Pending"),
            ("APPROVED", "Approved"),
            ("REJECTED", "Rejected"),
        ],
        default="PENDING",
    )
    rejection_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        # Keep approved/rejected flags in sync with verification_status
        if self.approved:
            self.verification_status = "APPROVED"
            self.rejected = False
        elif self.rejected:
            self.verification_status = "REJECTED"
            self.approved = False
        else:
            self.verification_status = "PENDING"
            self.approved = False
            self.rejected = False

        # Auto-geocode location if coordinates are missing
        if self.location and (self.latitude is None or self.longitude is None):
            try:
                from .geocoding import geocode_location
                geo = geocode_location(self.location)
                if geo:
                    self.latitude = geo[0]
                    self.longitude = geo[1]
            except Exception:
                pass

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} - {self.category}"


class VehicleCategory(models.Model):
    name = models.CharField(max_length=80, unique=True)
    value = models.CharField(max_length=40, unique=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

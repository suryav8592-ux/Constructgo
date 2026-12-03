from rest_framework import serializers

from .models import Vehicle, VehicleCategory
from .photo_urls import get_vehicle_photo_url


class VehicleSerializer(serializers.ModelSerializer):
    owner_name = serializers.SerializerMethodField()
    owner_email = serializers.EmailField(source="owner.email", read_only=True)
    owner_phone = serializers.CharField(source="owner.phone", read_only=True)
    daily_rate = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = Vehicle
        fields = [
            "id",
            "owner_name",
            "owner_email",
            "owner_phone",
            "name",
            "category",
            "registration_number",
            "description",
            "location",
            "hourly_rate",
            "daily_rate",
            "trip_rate",
            "photo_url",
            "available",
            "approved",
            "rejected",
            "verification_status",
            "created_at",
        ]

    def get_owner_name(self, vehicle):
        return vehicle.owner.get_full_name() or vehicle.owner.username

    def get_daily_rate(self, vehicle):
        return vehicle.daily_rate or vehicle.hourly_rate * 8

    def get_photo_url(self, vehicle):
        return get_vehicle_photo_url(vehicle, self.context.get("request"))


class NearbyVehicleSerializer(VehicleSerializer):
    distance_km = serializers.SerializerMethodField()

    class Meta(VehicleSerializer.Meta):
        fields = [*VehicleSerializer.Meta.fields, "distance_km"]

    def get_distance_km(self, vehicle):
        return self.context.get("distances_by_id", {}).get(vehicle.pk)


class OwnerVehicleSerializer(serializers.ModelSerializer):
    category = serializers.CharField()
    owner_name = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()
    has_document = serializers.SerializerMethodField()

    class Meta:
        model = Vehicle
        fields = [
            "id",
            "owner_name",
            "name",
            "category",
            "registration_number",
            "description",
            "location",
            "latitude",
            "longitude",
            "hourly_rate",
            "daily_rate",
            "trip_rate",
            "photo_url",
            "photo",
            "has_document",
            "document",
            "available",
            "approved",
            "rejected",
            "verification_status",
            "rejection_reason",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "owner_name",
            "approved",
            "rejected",
            "verification_status",
            "rejection_reason",
            "created_at",
        ]
        extra_kwargs = {
            "photo": {"write_only": True, "required": False},
            "document": {"write_only": True, "required": False},
            "daily_rate": {"required": False, "allow_null": True},
            "trip_rate": {"required": False, "allow_null": True},
            "registration_number": {"required": False, "allow_blank": True},
            "description": {"required": False},
        }

    def get_owner_name(self, vehicle):
        return vehicle.owner.get_full_name() or vehicle.owner.username

    def get_photo_url(self, vehicle):
        return get_vehicle_photo_url(vehicle, self.context.get("request"))

    def get_has_document(self, vehicle):
        return bool(vehicle.document)

    def validate_hourly_rate(self, value):
        if value <= 0:
            raise serializers.ValidationError("Hourly rate must be greater than zero.")
        return value

    def validate_category(self, value):
        if not VehicleCategory.objects.filter(value=value, is_active=True).exists():
            raise serializers.ValidationError("Choose an active equipment category.")
        return value

    def validate_daily_rate(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Daily rate must be greater than zero.")
        return value

    def validate_trip_rate(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Trip rate must be greater than zero.")
        return value

    def validate_latitude(self, value):
        if value is not None and not -90 <= value <= 90:
            raise serializers.ValidationError("Latitude must be between -90 and 90.")
        return value

    def validate_longitude(self, value):
        if value is not None and not -180 <= value <= 180:
            raise serializers.ValidationError("Longitude must be between -180 and 180.")
        return value

    def validate(self, attrs):
        location = attrs.get("location", getattr(self.instance, "location", None))
        latitude = attrs.get("latitude", getattr(self.instance, "latitude", None))
        longitude = attrs.get("longitude", getattr(self.instance, "longitude", None))

        if location:
            from .geocoding import geocode_location, haversine_distance
            geo = geocode_location(location)
            if geo:
                if latitude is None or longitude is None:
                    attrs["latitude"] = geo[0]
                    attrs["longitude"] = geo[1]
                    latitude, longitude = geo[0], geo[1]
                else:
                    dist = haversine_distance(latitude, longitude, geo[0], geo[1])
                    if dist > 40:
                        attrs["latitude"] = geo[0]
                        attrs["longitude"] = geo[1]
                        latitude, longitude = geo[0], geo[1]

        if (latitude is None) != (longitude is None):
            raise serializers.ValidationError(
                {"latitude": "Provide both latitude and longitude for a vehicle location."}
            )
        return attrs

    def validate_photo(self, uploaded_file):
        allowed_types = {"image/jpeg", "image/png", "image/webp"}
        if uploaded_file.content_type not in allowed_types:
            raise serializers.ValidationError("Upload a JPG, PNG, or WebP image.")
        if uploaded_file.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("Vehicle photos must be 5 MB or smaller.")
        signature = uploaded_file.read(12)
        uploaded_file.seek(0)
        is_valid_image = (
            signature.startswith(b"\xff\xd8\xff")
            or signature.startswith(b"\x89PNG\r\n\x1a\n")
            or (
                signature.startswith(b"RIFF")
                and signature[8:12] == b"WEBP"
            )
        )
        if not is_valid_image:
            raise serializers.ValidationError("The uploaded file is not a valid image.")
        return uploaded_file

    def validate_document(self, uploaded_file):
        allowed_types = {
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        }
        if uploaded_file.content_type not in allowed_types:
            raise serializers.ValidationError("Upload a PDF, DOC, or DOCX document.")
        if uploaded_file.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("Documents must be 10 MB or smaller.")
        signature = uploaded_file.read(8)
        uploaded_file.seek(0)
        is_valid_document = (
            signature.startswith(b"%PDF-")
            or signature.startswith(b"PK\x03\x04")
            or signature.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")
        )
        if not is_valid_document:
            raise serializers.ValidationError(
                "The uploaded file does not match a supported document format."
            )
        return uploaded_file

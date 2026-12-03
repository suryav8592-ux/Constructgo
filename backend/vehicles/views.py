from decimal import Decimal, InvalidOperation
from math import asin, cos, isfinite, radians, sin, sqrt
from pathlib import Path

from django.db.models import Q
from django.http import FileResponse
from rest_framework import generics
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Vehicle, VehicleCategory
from .serializers import NearbyVehicleSerializer, OwnerVehicleSerializer, VehicleSerializer


NEARBY_VEHICLE_RADIUS_KM = 50
EARTH_RADIUS_KM = 6371.0088


def customer_vehicle_queryset(params):
    queryset = Vehicle.objects.filter(
        available=True,
        approved=True,
        owner__is_active=True,
    ).select_related("owner")

    category = params.get("category")
    location = params.get("location")
    search = params.get("search")
    min_rate = params.get("min_rate")
    max_rate = params.get("max_rate")

    rates = {}
    for field, value in (("min_rate", min_rate), ("max_rate", max_rate)):
        if value:
            try:
                rate = Decimal(str(value))
            except (InvalidOperation, TypeError, ValueError) as error:
                raise ValidationError({field: "Enter a valid amount."}) from error
            if not rate.is_finite() or rate < 0:
                raise ValidationError(
                    {field: "Enter a finite, non-negative amount."}
                )
            rates[field] = rate

    if (
        "min_rate" in rates
        and "max_rate" in rates
        and rates["min_rate"] > rates["max_rate"]
    ):
        raise ValidationError(
            {"min_rate": "Minimum rate cannot be greater than maximum rate."}
        )

    if category:
        queryset = queryset.filter(category__iexact=category)
    if location:
        queryset = queryset.filter(location__icontains=location)
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search)
            | Q(description__icontains=search)
            | Q(location__icontains=search)
            | Q(owner__username__icontains=search)
        )
    if "min_rate" in rates:
        queryset = queryset.filter(hourly_rate__gte=rates["min_rate"])
    if "max_rate" in rates:
        queryset = queryset.filter(hourly_rate__lte=rates["max_rate"])

    return queryset


class IsVehicleOwner(BasePermission):
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        if request.user.role != "OWNER" and not request.user.is_superuser:
            raise PermissionDenied("A vehicle owner account is required.")
        return True


class CustomerVehicleListView(generics.ListAPIView):
    serializer_class = VehicleSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return customer_vehicle_queryset(self.request.query_params)


class CustomerNearbyVehicleListView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            raw_latitude = request.data["latitude"]
            raw_longitude = request.data["longitude"]
            if isinstance(raw_latitude, bool) or isinstance(raw_longitude, bool):
                raise TypeError
            latitude = float(raw_latitude)
            longitude = float(raw_longitude)
        except (KeyError, TypeError, ValueError) as error:
            raise ValidationError(
                {"location": "Provide valid latitude and longitude coordinates."}
            ) from error

        if (
            not isfinite(latitude)
            or not isfinite(longitude)
            or not -90 <= latitude <= 90
            or not -180 <= longitude <= 180
        ):
            raise ValidationError(
                {"location": "Latitude or longitude is outside the valid range."}
            )

        params = {}
        for key in ("category", "location", "search", "min_rate", "max_rate"):
            value = request.data.get(key)
            if value is None:
                continue
            if isinstance(value, bool) or not isinstance(value, (str, int, float, Decimal)):
                raise ValidationError({key: "Enter a valid filter value."})
            params[key] = str(value)

        # Enforce strict maximum radius of 50 km (never show vehicles above 50 km)
        MAX_RADIUS_KM = 50.0
        raw_radius = request.data.get("radius")
        radius_km = MAX_RADIUS_KM
        if raw_radius is not None:
            try:
                parsed_radius = float(raw_radius)
                if parsed_radius > 0 and isfinite(parsed_radius):
                    radius_km = min(parsed_radius, MAX_RADIUS_KM)
            except (TypeError, ValueError):
                pass
        radius_km = min(radius_km, MAX_RADIUS_KM)

        from .geocoding import geocode_location, get_district_for_coords, haversine_distance

        customer_district = get_district_for_coords(latitude, longitude)

        latitude_delta = radius_km / 110.574
        outermost_latitude = min(90, abs(latitude) + latitude_delta)
        longitude_delta = min(
            180,
            radius_km
            / (111.320 * max(abs(cos(radians(outermost_latitude))), 0.000001)),
        )
        west = longitude - longitude_delta
        east = longitude + longitude_delta

        box_q = Q(
            latitude__isnull=False,
            longitude__isnull=False,
            latitude__gte=max(-90, latitude - latitude_delta),
            latitude__lte=min(90, latitude + latitude_delta),
        )
        if west < -180:
            box_q &= (Q(longitude__gte=west + 360) | Q(longitude__lte=east))
        elif east > 180:
            box_q &= (Q(longitude__gte=west) | Q(longitude__lte=east - 360))
        else:
            box_q &= Q(longitude__gte=west, longitude__lte=east)

        # Also query vehicles in the same district or matching location text
        combined_q = box_q
        if customer_district:
            combined_q |= Q(location__icontains=customer_district)

        candidate_queryset = customer_vehicle_queryset(params).filter(combined_q)

        nearby_vehicles = []
        distances_by_id = {}
        for vehicle in candidate_queryset:
            veh_lat = vehicle.latitude
            veh_lon = vehicle.longitude
            if veh_lat is None or veh_lon is None:
                geo = geocode_location(vehicle.location)
                if geo:
                    veh_lat, veh_lon = geo[0], geo[1]
                else:
                    continue

            distance = haversine_distance(latitude, longitude, veh_lat, veh_lon)
            # Strictly do not show anything above 50 km
            if distance <= radius_km + 1e-9 and distance <= MAX_RADIUS_KM + 1e-9:
                nearby_vehicles.append(vehicle)
                distances_by_id[vehicle.pk] = round(distance, 1)

        # Sort vehicles in ascending order of proximity (nearest first)
        nearby_vehicles.sort(key=lambda v: distances_by_id.get(v.pk, 999999))

        serializer = NearbyVehicleSerializer(
            nearby_vehicles,
            many=True,
            context={"request": request, "distances_by_id": distances_by_id},
        )
        return Response(serializer.data)


class VehicleCategoryListView(generics.ListAPIView):
    permission_classes = [AllowAny]

    def list(self, request, *args, **kwargs):
        return Response(
            list(
                VehicleCategory.objects.filter(is_active=True)
                .order_by("name")
                .values("id", "value", "name")
            )
        )


class CustomerVehicleDetailView(generics.RetrieveAPIView):
    serializer_class = VehicleSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return Vehicle.objects.filter(
            available=True,
            approved=True,
            owner__is_active=True,
        ).select_related("owner")


class OwnerVehicleListCreateView(generics.ListCreateAPIView):
    serializer_class = OwnerVehicleSerializer
    permission_classes = [IsVehicleOwner]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return Vehicle.objects.filter(owner=self.request.user).select_related("owner")

    def perform_create(self, serializer):
        # Every added vehicle requires separate admin verification and document review
        serializer.save(
            owner=self.request.user,
            approved=False,
            rejected=False,
            verification_status="PENDING",
        )


class OwnerVehicleDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = OwnerVehicleSerializer
    permission_classes = [IsVehicleOwner]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return Vehicle.objects.filter(owner=self.request.user).select_related("owner")


class OwnerVehicleDocumentView(generics.GenericAPIView):
    permission_classes = [IsVehicleOwner]

    def get(self, request, pk):
        vehicle = Vehicle.objects.filter(owner=request.user, pk=pk).first()
        if not vehicle:
            raise NotFound("Vehicle listing not found.")
        if not vehicle.document:
            raise NotFound("No ownership document is attached to this vehicle.")

        filename = Path(vehicle.document.name).name
        response = FileResponse(
            vehicle.document.open("rb"),
            as_attachment=True,
            filename=filename,
            content_type="application/octet-stream",
        )
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response

from tempfile import TemporaryDirectory

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, override_settings
from decimal import Decimal
from math import degrees

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import Vehicle


class CustomerVehicleApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        owner = user_model.objects.create_user(
            username="equipment-owner",
            password="secure-pass-123",
            first_name="Jordan",
            email="jordan-owner@example.com",
            phone="+919876543210",
        )
        self.vehicle = Vehicle.objects.create(
            owner=owner,
            name="Site Excavator",
            category="EXCAVATOR",
            description="Tracked excavator for site work.",
            location="Nairobi",
            latitude=0,
            longitude=0,
            hourly_rate="2500.00",
            available=True,
            approved=True,
            photo_url="https://example.com/excavator.jpg",
        )

    def test_listing_includes_rates_photo_and_public_owner_name(self):
        response = self.client.get(reverse("customer-vehicles"))

        self.assertEqual(response.status_code, 200)
        vehicle = response.data[0]
        self.assertEqual(vehicle["owner_name"], "Jordan")
        self.assertEqual(vehicle["owner_email"], "jordan-owner@example.com")
        self.assertEqual(vehicle["owner_phone"], "+919876543210")
        self.assertEqual(vehicle["daily_rate"], Decimal("20000.00"))
        self.assertEqual(vehicle["photo_url"], "https://example.com/excavator.jpg")

    def test_search_filters_vehicles(self):
        response = self.client.get(
            reverse("customer-vehicles"),
            {"search": "excavator", "location": "Nairobi", "max_rate": "3000"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)

    def test_invalid_rate_filter_returns_validation_error(self):
        response = self.client.get(
            reverse("customer-vehicles"),
            {"min_rate": "not-a-number"},
        )

        self.assertEqual(response.status_code, 400)

    def test_nearby_search_returns_only_vehicles_inside_50_km(self):
        radius_vehicle = Vehicle.objects.create(
            owner=self.vehicle.owner,
            name="Within range",
            category="EXCAVATOR",
            location="Nearby",
            latitude=degrees(49.9 / 6371.0088),
            longitude=0,
            hourly_rate="2500.00",
            available=True,
            approved=True,
        )
        boundary_vehicle = Vehicle.objects.create(
            owner=self.vehicle.owner,
            name="At radius boundary",
            category="EXCAVATOR",
            location="Nearby",
            latitude=degrees(50 / 6371.0088),
            longitude=0,
            hourly_rate="2500.00",
            available=True,
            approved=True,
        )
        Vehicle.objects.create(
            owner=self.vehicle.owner,
            name="Outside range",
            category="EXCAVATOR",
            location="Far away",
            latitude=degrees(50.1 / 6371.0088),
            longitude=0,
            hourly_rate="2500.00",
            available=True,
            approved=True,
        )

        response = self.client.post(
            reverse("customer-nearby-vehicles"),
            {"latitude": 0, "longitude": 0},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {vehicle["name"] for vehicle in response.data},
            {self.vehicle.name, radius_vehicle.name, boundary_vehicle.name},
        )
        self.assertAlmostEqual(
            next(
                vehicle["distance_km"]
                for vehicle in response.data
                if vehicle["id"] == radius_vehicle.pk
            ),
            49.9,
            places=1,
        )
        self.assertNotIn("latitude", response.data[0])
        self.assertNotIn("longitude", response.data[0])

    def test_nearby_search_requires_valid_customer_coordinates(self):
        response = self.client.post(
            reverse("customer-nearby-vehicles"),
            {"latitude": 91, "longitude": 0},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_vehicle_detail_is_available(self):
        response = self.client.get(
            reverse("customer-vehicle-detail", args=[self.vehicle.pk])
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["name"], "Site Excavator")

    def test_seeded_demo_vehicles_get_local_sample_photos(self):
        demo_owner = get_user_model().objects.create_user(
            username="constructgo_demo_fleet",
            password="secure-pass-123",
            role="OWNER",
        )
        demo_vehicle = Vehicle.objects.create(
            owner=demo_owner,
            name="Demo JCB 3DX Backhoe Loader",
            category="JCB",
            location="Pune",
            hourly_rate="1800.00",
            available=True,
            approved=True,
        )

        response = self.client.get(
            reverse("customer-vehicle-detail", args=[demo_vehicle.pk])
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["photo_url"],
            "/images/vehicles/demo-backhoe.jpg",
        )

    def test_unapproved_vehicle_is_not_public(self):
        self.vehicle.approved = False
        self.vehicle.save(update_fields=["approved"])

        response = self.client.get(
            reverse("customer-vehicle-detail", args=[self.vehicle.pk])
        )

        self.assertEqual(response.status_code, 404)


@override_settings(
    MEDIA_ROOT=TemporaryDirectory().name,
    PRIVATE_MEDIA_ROOT=TemporaryDirectory().name,
)
class OwnerVehicleApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="fleet-owner",
            password="secure-pass-123",
            role="OWNER",
        )
        self.other_owner = user_model.objects.create_user(
            username="another-owner",
            password="secure-pass-123",
            role="OWNER",
        )
        self.customer = user_model.objects.create_user(
            username="vehicle-customer",
            password="secure-pass-123",
        )
        self.client.force_authenticate(user=self.owner)

    def vehicle_payload(self):
        return {
            "name": "Owner Loader",
            "category": "JCB",
            "description": "Loader available for construction.",
            "location": "Nairobi",
            "latitude": "1.292100",
            "longitude": "36.821900",
            "hourly_rate": "1200.00",
            "daily_rate": "8500.00",
            "available": "true",
        }

    def test_owner_can_create_edit_and_toggle_availability(self):
        create = self.client.post(
            reverse("owner-vehicles"),
            self.vehicle_payload(),
            format="multipart",
        )

        self.assertEqual(create.status_code, 201)
        self.assertFalse(create.data["approved"])
        self.assertEqual(create.data["latitude"], 1.2921)
        self.assertEqual(create.data["longitude"], 36.8219)
        vehicle_id = create.data["id"]

        update = self.client.patch(
            reverse("owner-vehicle-detail", args=[vehicle_id]),
            {"hourly_rate": "1400.00", "available": "false"},
            format="multipart",
        )

        self.assertEqual(update.status_code, 200)
        self.assertEqual(Decimal(update.data["hourly_rate"]), Decimal("1400.00"))
        self.assertFalse(update.data["available"])

    def test_owner_vehicle_requires_valid_coordinate_pair(self):
        response = self.client.post(
            reverse("owner-vehicles"),
            {
                **self.vehicle_payload(),
                "longitude": "",
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)

        response = self.client.post(
            reverse("owner-vehicles"),
            {**self.vehicle_payload(), "latitude": "91"},
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)

    def test_owner_can_upload_photo_and_private_document(self):
        photo = SimpleUploadedFile(
            "loader.png",
            b"\x89PNG\r\n\x1a\nvalid test image bytes",
            content_type="image/png",
        )
        document = SimpleUploadedFile(
            "registration.pdf",
            b"%PDF-1.4 private registration",
            content_type="application/pdf",
        )

        response = self.client.post(
            reverse("owner-vehicles"),
            {
                **self.vehicle_payload(),
                "photo": photo,
                "document": document,
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data["photo_url"].endswith("loader.png"))
        self.assertTrue(response.data["has_document"])
        self.assertNotIn("document_url", response.data)

    def test_owner_cannot_manage_another_owners_listing(self):
        vehicle = Vehicle.objects.create(
            owner=self.other_owner,
            **{
                key: value
                for key, value in self.vehicle_payload().items()
                if key != "available"
            },
        )

        response = self.client.patch(
            reverse("owner-vehicle-detail", args=[vehicle.pk]),
            {"hourly_rate": "1.00"},
            format="json",
        )

        self.assertEqual(response.status_code, 404)

    def test_customer_cannot_create_owner_vehicle(self):
        self.client.force_authenticate(user=self.customer)

        response = self.client.post(
            reverse("owner-vehicles"),
            self.vehicle_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_uploaded_documents_are_downloadable_only_by_the_owner(self):
        document = SimpleUploadedFile(
            "ownership.pdf",
            b"%PDF-1.4 private",
            content_type="application/pdf",
        )
        vehicle = Vehicle.objects.create(
            owner=self.owner,
            name="Documented Loader",
            category="JCB",
            location="Nairobi",
            hourly_rate="1200.00",
            document=document,
        )
        document_url = reverse("owner-vehicle-document", args=[vehicle.pk])

        owner_response = self.client.get(document_url)
        self.assertEqual(owner_response.status_code, 200)
        self.assertEqual(owner_response["Cache-Control"], "private, no-store")

        self.client.force_authenticate(user=self.other_owner)
        other_owner_response = self.client.get(document_url)
        self.assertEqual(other_owner_response.status_code, 404)

    def test_superuser_must_verify_owner_before_approving_listing(self):
        vehicle = Vehicle.objects.create(
            owner=self.owner,
            name="Review Loader",
            category="JCB",
            location="Nairobi",
            hourly_rate="1200.00",
        )
        admin = get_user_model().objects.create_superuser(
            username="listing-admin",
            email="listing-admin@example.com",
            password="secure-pass-123",
        )
        self.client.force_authenticate(user=admin)

        rejected = self.client.patch(
            reverse("superuser-vehicle-detail", args=[vehicle.pk]),
            {"approved": True},
            format="json",
        )
        self.assertEqual(rejected.status_code, 400)
        vehicle.refresh_from_db()
        self.assertFalse(vehicle.approved)

        self.owner.is_verified = True
        self.owner.save(update_fields=["is_verified"])
        approved = self.client.patch(
            reverse("superuser-vehicle-detail", args=[vehicle.pk]),
            {"approved": True},
            format="json",
        )
        self.assertEqual(approved.status_code, 200)
        self.assertTrue(approved.data["approved"])

    def test_django_admin_listing_form_handles_private_documents(self):
        document = SimpleUploadedFile(
            "admin-review.pdf",
            b"%PDF-1.4 private admin review",
            content_type="application/pdf",
        )
        vehicle = Vehicle.objects.create(
            owner=self.owner,
            name="Admin Review Loader",
            category="JCB",
            location="Nairobi",
            hourly_rate="1200.00",
            document=document,
        )
        admin = get_user_model().objects.create_superuser(
            username="django-admin",
            email="django-admin@example.com",
            password="secure-pass-123",
        )
        django_client = Client()
        django_client.force_login(admin)

        response = django_client.get(
            reverse("admin:vehicles_vehicle_change", args=[vehicle.pk])
        )

        self.assertEqual(response.status_code, 200)

    def test_manual_location_auto_geocodes_and_appears_in_customer_nearby(self):
        self.owner.is_verified = True
        self.owner.save(update_fields=["is_verified"])
        self.client.force_authenticate(user=self.owner)

        create_response = self.client.post(
            reverse("owner-vehicles"),
            {
                "name": "Payyoli Tipper",
                "category": "JCB",
                "location": "payyoli,kozhikode",
                "hourly_rate": "1500.00",
            },
            format="json",
        )
        self.assertEqual(create_response.status_code, 201)
        self.assertFalse(create_response.data["approved"])
        self.assertEqual(create_response.data["verification_status"], "PENDING")
        self.assertAlmostEqual(create_response.data["latitude"], 11.5239, places=2)
        self.assertAlmostEqual(create_response.data["longitude"], 75.6421, places=2)

        # Admin reviews documents and approves the vehicle
        admin = get_user_model().objects.create_superuser(
            username="approving-admin",
            email="approving-admin@example.com",
            password="secure-pass-123",
        )
        self.client.force_authenticate(user=admin)
        approve_resp = self.client.patch(
            reverse("superuser-vehicle-detail", args=[create_response.data["id"]]),
            {"approved": True},
            format="json",
        )
        self.assertEqual(approve_resp.status_code, 200)
        self.assertTrue(approve_resp.data["approved"])

        # Customer searches from Kozhikode center with 50km radius
        self.client.logout()
        nearby_response = self.client.post(
            reverse("customer-nearby-vehicles"),
            {
                "latitude": 11.258753,
                "longitude": 75.780410,
                "radius": 50,
            },
            format="json",
        )
        self.assertEqual(nearby_response.status_code, 200)
        returned_ids = [item["id"] for item in nearby_response.data]
        self.assertIn(create_response.data["id"], returned_ids)
        payyoli_result = next(item for item in nearby_response.data if item["id"] == create_response.data["id"])
        self.assertLessEqual(payyoli_result["distance_km"], 50)
        self.assertGreater(payyoli_result["distance_km"], 30)

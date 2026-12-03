from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Booking, Payment
from vehicles.models import Vehicle


class CustomerBookingApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.customer = user_model.objects.create_user(
            username="project-customer",
            password="secure-pass-123",
        )
        self.owner = user_model.objects.create_user(
            username="vehicle-owner",
            password="secure-pass-123",
            role="OWNER",
            email="vehicle-owner@example.com",
            phone="+919876543210",
        )
        self.vehicle = Vehicle.objects.create(
            owner=self.owner,
            name="Loader",
            category="JCB",
            location="Nairobi",
            hourly_rate="1500.00",
            daily_rate="10000.00",
            available=True,
            approved=True,
        )
        self.client.force_authenticate(user=self.customer)
        self.url = reverse("customer-bookings")
        self.payload = {
            "vehicle": self.vehicle.pk,
            "work_location": "Westlands construction site",
            "work_date": (timezone.localdate() + timedelta(days=2)).isoformat(),
            "start_time": "10:00",
            "duration": 3,
            "rental_unit": "HOUR",
        }

    def test_customer_can_create_and_view_booking_history(self):
        create_response = self.client.post(self.url, self.payload, format="json")

        self.assertEqual(create_response.status_code, 201)
        self.assertEqual(create_response.data["vehicle_name"], "Loader")
        self.assertEqual(create_response.data["owner_email"], "vehicle-owner@example.com")
        self.assertEqual(create_response.data["owner_phone"], "+919876543210")
        self.assertEqual(create_response.data["estimated_total"], Decimal("4500.00"))
        self.assertEqual(create_response.data["status"], "PENDING")

        history_response = self.client.get(self.url)
        self.assertEqual(history_response.status_code, 200)
        self.assertEqual(len(history_response.data), 1)

    def test_daily_booking_uses_daily_rate(self):
        payload = {**self.payload, "rental_unit": "DAY", "duration": 2}

        response = self.client.post(self.url, payload, format="json")

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["estimated_total"], Decimal("20000.00"))

    def test_customer_can_set_work_site_coordinates(self):
        payload = {
            **self.payload,
            "work_latitude": "12.971600",
            "work_longitude": "77.594600",
        }

        response = self.client.post(self.url, payload, format="json")

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Decimal(response.data["work_latitude"]), Decimal("12.971600"))
        self.assertEqual(Decimal(response.data["work_longitude"]), Decimal("77.594600"))

    def test_customer_must_send_valid_coordinate_pair(self):
        response = self.client.post(
            self.url,
            {**self.payload, "work_latitude": "12.5"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        out_of_range = self.client.post(
            self.url,
            {
                **self.payload,
                "work_latitude": "91",
                "work_longitude": "77.5",
            },
            format="json",
        )
        self.assertEqual(out_of_range.status_code, 400)

    def test_overlapping_active_booking_is_rejected(self):
        first = self.client.post(self.url, self.payload, format="json")
        overlapping = {
            **self.payload,
            "start_time": "11:00",
            "duration": 2,
        }

        response = self.client.post(self.url, overlapping, format="json")

        self.assertEqual(first.status_code, 201)
        self.assertEqual(response.status_code, 400)
        self.assertIn("already has a booking", str(response.data))

    def test_customer_can_cancel_pending_booking(self):
        booking = Booking.objects.create(
            customer=self.customer,
            vehicle=self.vehicle,
            work_location=self.payload["work_location"],
            work_date=timezone.localdate() + timedelta(days=2),
            start_time="10:00",
            duration=2,
        )

        response = self.client.post(
            reverse("customer-booking-cancel", args=[booking.pk])
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "CANCELLED")

    def test_completed_booking_can_be_reviewed_only_once(self):
        booking = Booking.objects.create(
            customer=self.customer,
            vehicle=self.vehicle,
            work_location=self.payload["work_location"],
            work_date=timezone.localdate(),
            start_time="10:00",
            duration=2,
            status="COMPLETED",
        )
        url = reverse("customer-booking-review", args=[booking.pk])

        response = self.client.post(
            url,
            {"rating": 5, "comment": "Great work."},
            format="json",
        )
        duplicate_response = self.client.post(
            url,
            {"rating": 4, "comment": "Second review."},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["review"]["rating"], 5)
        self.assertEqual(duplicate_response.status_code, 400)

    def test_review_is_not_allowed_before_work_is_completed(self):
        booking = Booking.objects.create(
            customer=self.customer,
            vehicle=self.vehicle,
            work_location=self.payload["work_location"],
            work_date=timezone.localdate() + timedelta(days=2),
            start_time="10:00",
            duration=2,
        )

        response = self.client.post(
            reverse("customer-booking-review", args=[booking.pk]),
            {"rating": 5, "comment": "Good."},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_customer_can_report_direct_payment_only_after_work_is_completed(self):
        booking = Booking.objects.create(
            customer=self.customer,
            vehicle=self.vehicle,
            work_location=self.payload["work_location"],
            work_date=timezone.localdate(),
            start_time="10:00",
            duration=3,
            status="IN_PROGRESS",
        )
        url = reverse("customer-booking-payment", args=[booking.pk])
        payload = {
            "amount": "4700.00",
            "method": "UPI",
            "reference": "TXN-123",
            "customer_note": "Paid after work.",
        }

        rejected = self.client.post(url, payload, format="json")
        self.assertEqual(rejected.status_code, 400)

        booking.status = "COMPLETED"
        booking.save(update_fields=["status"])
        submitted = self.client.post(url, payload, format="json")
        duplicate = self.client.post(url, payload, format="json")

        self.assertEqual(submitted.status_code, 201)
        self.assertEqual(submitted.data["status"], "SUBMITTED")
        self.assertEqual(Decimal(submitted.data["amount"]), Decimal("4700.00"))
        self.assertEqual(duplicate.status_code, 400)

    def test_customer_cannot_report_non_positive_or_another_customers_payment(self):
        booking = Booking.objects.create(
            customer=self.customer,
            vehicle=self.vehicle,
            work_location=self.payload["work_location"],
            work_date=timezone.localdate(),
            start_time="10:00",
            duration=3,
            status="COMPLETED",
        )
        url = reverse("customer-booking-payment", args=[booking.pk])
        invalid = self.client.post(
            url,
            {"amount": "0", "method": "CASH"},
            format="json",
        )
        self.assertEqual(invalid.status_code, 400)

        another_customer = get_user_model().objects.create_user(
            username="another-customer",
            password="secure-pass-123",
        )
        self.client.force_authenticate(user=another_customer)
        hidden = self.client.post(
            url,
            {"amount": "100", "method": "CASH"},
            format="json",
        )
        self.assertEqual(hidden.status_code, 404)

    def test_customer_can_record_demo_payment_after_work_is_completed(self):
        booking = Booking.objects.create(
            customer=self.customer,
            vehicle=self.vehicle,
            work_location=self.payload["work_location"],
            work_date=timezone.localdate(),
            start_time="10:00",
            duration=3,
            status="COMPLETED",
        )

        response = self.client.post(
            reverse("customer-booking-payment", args=[booking.pk]),
            {"amount": "4700.00", "method": "DEMO"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["method"], "DEMO")
        self.assertEqual(response.data["method_label"], "Demo payment (simulated)")
        self.assertEqual(response.data["status"], "SUBMITTED")

    def test_booking_endpoints_require_authentication(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 401)


class OwnerBookingApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="booking-owner",
            password="secure-pass-123",
            role="OWNER",
        )
        self.other_owner = user_model.objects.create_user(
            username="other-booking-owner",
            password="secure-pass-123",
            role="OWNER",
        )
        self.customer = user_model.objects.create_user(
            username="booking-customer",
            password="secure-pass-123",
        )
        self.vehicle = Vehicle.objects.create(
            owner=self.owner,
            name="Owner Crane",
            category="CRANE",
            location="Nairobi",
            hourly_rate="3000.00",
            available=True,
            approved=True,
        )
        self.booking = Booking.objects.create(
            customer=self.customer,
            vehicle=self.vehicle,
            work_location="Project site",
            work_date=timezone.localdate() + timedelta(days=1),
            start_time="09:00",
            duration=4,
        )
        self.client.force_authenticate(user=self.owner)

    def test_owner_can_view_and_progress_owned_booking(self):
        list_response = self.client.get(reverse("owner-bookings"))
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(len(list_response.data), 1)
        self.assertEqual(list_response.data[0]["customer_name"], "booking-customer")

        status_url = reverse("owner-booking-status", args=[self.booking.pk])
        accept = self.client.patch(status_url, {"status": "ACCEPTED"}, format="json")
        start = self.client.patch(status_url, {"status": "IN_PROGRESS"}, format="json")
        complete = self.client.patch(status_url, {"status": "COMPLETED"}, format="json")

        self.assertEqual(accept.status_code, 200)
        self.assertEqual(start.status_code, 200)
        self.assertEqual(complete.status_code, 200)
        self.assertEqual(complete.data["status"], "COMPLETED")

    def test_owner_can_reject_pending_request_but_not_skip_statuses(self):
        status_url = reverse("owner-booking-status", args=[self.booking.pk])

        invalid_transition = self.client.patch(
            status_url,
            {"status": "COMPLETED"},
            format="json",
        )
        rejected = self.client.patch(
            status_url,
            {"status": "REJECTED"},
            format="json",
        )

        self.assertEqual(invalid_transition.status_code, 400)
        self.assertEqual(rejected.status_code, 200)
        self.assertEqual(rejected.data["status"], "REJECTED")

    def test_owner_cannot_update_another_owners_booking(self):
        self.vehicle.owner = self.other_owner
        self.vehicle.save(update_fields=["owner"])

        response = self.client.patch(
            reverse("owner-booking-status", args=[self.booking.pk]),
            {"status": "ACCEPTED"},
            format="json",
        )

        self.assertEqual(response.status_code, 404)

    def test_owner_can_confirm_or_dispute_customer_payment(self):
        self.booking.status = "COMPLETED"
        self.booking.save(update_fields=["status"])
        payment = Payment.objects.create(
            booking=self.booking,
            amount="12000.00",
            method="BANK_TRANSFER",
            reference="BANK-901",
        )
        url = reverse("owner-payment-status", args=[payment.pk])

        confirmed = self.client.patch(
            url,
            {"status": "CONFIRMED"},
            format="json",
        )
        duplicate = self.client.patch(
            url,
            {"status": "DISPUTED"},
            format="json",
        )

        self.assertEqual(confirmed.status_code, 200)
        self.assertEqual(confirmed.data["status"], "CONFIRMED")
        self.assertEqual(duplicate.status_code, 400)

    def test_owner_must_include_reason_when_disputing_payment(self):
        self.booking.status = "COMPLETED"
        self.booking.save(update_fields=["status"])
        payment = Payment.objects.create(
            booking=self.booking,
            amount="12000.00",
            method="CASH",
        )
        response = self.client.patch(
            reverse("owner-payment-status", args=[payment.pk]),
            {"status": "DISPUTED"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_owner_cannot_confirm_payment_for_another_owner(self):
        self.booking.status = "COMPLETED"
        self.booking.save(update_fields=["status"])
        payment = Payment.objects.create(
            booking=self.booking,
            amount="12000.00",
            method="CASH",
        )
        self.client.force_authenticate(user=self.other_owner)
        response = self.client.patch(
            reverse("owner-payment-status", args=[payment.pk]),
            {"status": "CONFIRMED"},
            format="json",
        )
        self.assertEqual(response.status_code, 404)

    def test_verified_owner_can_simulate_payout_of_confirmed_earnings(self):
        self.booking.status = "COMPLETED"
        self.booking.save(update_fields=["status"])
        self.owner.is_verified = True
        self.owner.payout_bank_name = "Demo Bank"
        self.owner.payout_account_name = "Owner Example"
        self.owner.payout_demo_reference = "DEMO-0001"
        self.owner.save(update_fields=[
            "is_verified",
            "payout_bank_name",
            "payout_account_name",
            "payout_demo_reference",
        ])
        Payment.objects.create(
            booking=self.booking,
            amount="12000.00",
            method="BANK_TRANSFER",
            status="CONFIRMED",
        )
        url = reverse("owner-demo-payouts")

        before = self.client.get(url)
        payout = self.client.post(url, {}, format="json")
        after = self.client.get(url)

        self.assertEqual(before.status_code, 200)
        self.assertEqual(before.data["available"], "12000.00")
        self.assertEqual(payout.status_code, 201)
        self.assertEqual(payout.data["available"], "0.00")
        self.assertEqual(payout.data["payouts"][0]["status"], "SIMULATED")
        self.assertEqual(after.data["paid_out"], "12000.00")

    def test_demo_payout_requires_verified_owner_and_confirmed_earnings(self):
        url = reverse("owner-demo-payouts")

        unverified = self.client.post(url, {}, format="json")
        self.assertEqual(unverified.status_code, 400)

        self.owner.is_verified = True
        self.owner.payout_bank_name = "Demo Bank"
        self.owner.payout_account_name = "Owner Example"
        self.owner.payout_demo_reference = "DEMO-0001"
        self.owner.save(update_fields=[
            "is_verified",
            "payout_bank_name",
            "payout_account_name",
            "payout_demo_reference",
        ])
        no_earnings = self.client.post(url, {}, format="json")
        self.assertEqual(no_earnings.status_code, 400)

    def test_customers_cannot_access_owner_demo_payouts(self):
        self.client.force_authenticate(user=self.customer)

        response = self.client.get(reverse("owner-demo-payouts"))

        self.assertEqual(response.status_code, 403)


class BookingLocationSharingApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.customer = user_model.objects.create_user(
            username="location-customer",
            password="secure-pass-123",
        )
        self.owner = user_model.objects.create_user(
            username="location-owner",
            password="secure-pass-123",
            role="OWNER",
        )
        self.other_customer = user_model.objects.create_user(
            username="other-location-customer",
            password="secure-pass-123",
        )
        self.vehicle = Vehicle.objects.create(
            owner=self.owner,
            name="Location Loader",
            category="JCB",
            location="Nairobi",
            hourly_rate="1500.00",
            available=True,
            approved=True,
        )
        self.booking = Booking.objects.create(
            customer=self.customer,
            vehicle=self.vehicle,
            work_location="Project site",
            work_date=timezone.localdate(),
            start_time="09:00",
            duration=2,
            status="ACCEPTED",
        )
        self.url = reverse("booking-location", args=[self.booking.pk])

    def opt_in(self, user):
        self.client.force_authenticate(user=user)
        return self.client.post(
            self.url,
            {"sharing": True},
            format="json",
        )

    def share_location(self, user, latitude, longitude):
        self.client.force_authenticate(user=user)
        return self.client.post(
            self.url,
            {"sharing": True, "latitude": latitude, "longitude": longitude},
            format="json",
        )

    def test_gps_is_not_collected_or_visible_until_both_participants_opt_in(self):
        rejected_gps = self.share_location(
            self.customer, "12.971600", "77.594600"
        )
        self.assertEqual(rejected_gps.status_code, 400)
        self.booking.refresh_from_db()
        self.assertIsNone(self.booking.customer_latitude)

        customer_consent = self.opt_in(self.customer)
        owner_consent = self.opt_in(self.owner)
        self.assertTrue(customer_consent.data["my_sharing_enabled"])
        self.assertTrue(owner_consent.data["my_sharing_enabled"])
        self.assertFalse(owner_consent.data["locations_visible"])

        self.share_location(self.customer, "12.971600", "77.594600")
        owner_share = self.share_location(self.owner, "12.935200", "77.624500")
        self.assertTrue(owner_share.data["locations_visible"])
        self.assertEqual(owner_share.data["customer_location"]["latitude"], "12.971600")
        self.assertEqual(owner_share.data["owner_location"]["longitude"], "77.624500")

    def test_stopping_sharing_hides_locations_and_clears_the_users_position(self):
        self.opt_in(self.customer)
        self.opt_in(self.owner)
        self.share_location(self.customer, "12.971600", "77.594600")
        self.share_location(self.owner, "12.935200", "77.624500")
        self.client.force_authenticate(user=self.customer)

        stopped = self.client.post(
            self.url,
            {"sharing": False},
            format="json",
        )

        self.assertEqual(stopped.status_code, 200)
        self.assertFalse(stopped.data["my_sharing_enabled"])
        self.assertFalse(stopped.data["locations_visible"])
        self.booking.refresh_from_db()
        self.assertIsNone(self.booking.customer_latitude)
        self.assertIsNone(self.booking.owner_latitude)
        self.assertFalse(self.booking.customer_location_sharing)

    def test_locations_older_than_ninety_seconds_are_not_disclosed(self):
        self.opt_in(self.customer)
        self.opt_in(self.owner)
        self.share_location(self.customer, "12.971600", "77.594600")
        self.share_location(self.owner, "12.935200", "77.624500")
        stale_time = timezone.now() - timedelta(seconds=91)
        self.booking.customer_location_updated_at = stale_time
        self.booking.owner_location_updated_at = stale_time
        self.booking.save(update_fields=[
            "customer_location_updated_at",
            "owner_location_updated_at",
        ])
        self.client.force_authenticate(user=self.owner)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["locations_visible"])
        self.assertIsNone(response.data["customer_location"])
        self.assertIsNone(response.data["owner_location"])

    def test_pending_bookings_cannot_start_location_sharing(self):
        self.booking.status = "PENDING"
        self.booking.save(update_fields=["status"])
        self.client.force_authenticate(user=self.customer)

        response = self.client.post(
            self.url,
            {"sharing": True, "latitude": "12.971600", "longitude": "77.594600"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_unrelated_users_cannot_read_or_update_booking_locations(self):
        self.client.force_authenticate(user=self.other_customer)

        read_response = self.client.get(self.url)
        update_response = self.client.post(
            self.url,
            {"sharing": True, "latitude": "12.971600", "longitude": "77.594600"},
            format="json",
        )

        self.assertEqual(read_response.status_code, 404)
        self.assertEqual(update_response.status_code, 404)

    def test_completing_booking_clears_all_live_location_data(self):
        self.opt_in(self.customer)
        self.opt_in(self.owner)
        self.share_location(self.customer, "12.971600", "77.594600")
        self.share_location(self.owner, "12.935200", "77.624500")
        self.client.force_authenticate(user=self.owner)

        response = self.client.patch(
            reverse("owner-booking-status", args=[self.booking.pk]),
            {"status": "IN_PROGRESS"},
            format="json",
        )
        response = self.client.patch(
            reverse("owner-booking-status", args=[self.booking.pk]),
            {"status": "COMPLETED"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.booking.refresh_from_db()
        self.assertFalse(self.booking.customer_location_sharing)
        self.assertFalse(self.booking.owner_location_sharing)
        self.assertIsNone(self.booking.customer_latitude)
        self.assertIsNone(self.booking.owner_latitude)


class AdminPaymentMonitoringApiTests(APITestCase):
    def test_superuser_can_monitor_payment_details(self):
        user_model = get_user_model()
        customer = user_model.objects.create_user(
            username="paying-customer",
            password="secure-pass-123",
        )
        owner = user_model.objects.create_user(
            username="paid-owner",
            password="secure-pass-123",
            role="OWNER",
        )
        admin = user_model.objects.create_superuser(
            username="payment-admin",
            email="payment-admin@example.com",
            password="secure-pass-123",
        )
        vehicle = Vehicle.objects.create(
            owner=owner,
            name="Payment Crane",
            category="CRANE",
            location="Nairobi",
            hourly_rate="3000.00",
        )
        booking = Booking.objects.create(
            customer=customer,
            vehicle=vehicle,
            work_location="Project site",
            work_date=timezone.localdate(),
            start_time="09:00",
            duration=2,
            status="COMPLETED",
        )
        Payment.objects.create(
            booking=booking,
            amount="6500.00",
            method="UPI",
            reference="UPI-7788",
        )
        self.client.force_authenticate(user=admin)

        response = self.client.get(reverse("superuser-payments"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["customer"], "paying-customer")
        self.assertEqual(response.data[0]["owner"], "paid-owner")
        self.assertEqual(response.data[0]["vehicle"], "Payment Crane")
        self.assertEqual(response.data[0]["amount"], Decimal("6500.00"))
        self.assertEqual(response.data[0]["reference"], "UPI-7788")

    def test_regular_customer_cannot_monitor_all_payment_details(self):
        customer = get_user_model().objects.create_user(
            username="regular-payment-user",
            password="secure-pass-123",
        )
        self.client.force_authenticate(user=customer)
        response = self.client.get(reverse("superuser-payments"))
        self.assertEqual(response.status_code, 403)

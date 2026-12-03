from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from vehicles.models import Vehicle


class Command(BaseCommand):
    help = "Add public demo equipment listings without creating a usable demo login."

    listings = (
        {
            "name": "Demo JCB 3DX Backhoe Loader",
            "category": "JCB",
            "description": "Sample backhoe loader listing for exploring the customer equipment flow.",
            "location": "Pune, Maharashtra",
            "hourly_rate": "1800.00",
            "daily_rate": "12500.00",
        },
        {
            "name": "Demo Hydraulic Excavator",
            "category": "EXCAVATOR",
            "description": "Sample excavator listing suitable for earthmoving and site preparation.",
            "location": "Nashik, Maharashtra",
            "hourly_rate": "2400.00",
            "daily_rate": "16800.00",
        },
        {
            "name": "Demo Tipper Truck",
            "category": "TIPPER",
            "description": "Sample tipper listing for hauling construction material and debris.",
            "location": "Mumbai, Maharashtra",
            "hourly_rate": "1500.00",
            "daily_rate": "10500.00",
        },
    )

    @transaction.atomic
    def handle(self, *args, **options):
        user_model = get_user_model()
        owner, created = user_model.objects.get_or_create(
            username="constructgo_demo_fleet",
            defaults={
                "first_name": "Demo Equipment Provider",
                "email": "",
                "role": user_model.Role.OWNER,
                "is_active": True,
            },
        )
        if owner.role != user_model.Role.OWNER:
            raise CommandError(
                "The constructgo_demo_fleet username is already used by a non-owner account."
            )
        if created:
            owner.set_unusable_password()
            owner.save(update_fields=["password"])

        created_count = 0
        for listing in self.listings:
            _, was_created = Vehicle.objects.get_or_create(
                owner=owner,
                name=listing["name"],
                defaults={
                    **listing,
                    "available": True,
                    "approved": True,
                },
            )
            created_count += int(was_created)

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo inventory ready: {created_count} new listings added; "
                f"{len(self.listings)} sample listings are available."
            )
        )

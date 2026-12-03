from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (
        ("ConstructGo Role", {"fields": ("role",)}),
        (
            "Owner Profile",
            {"fields": ("phone", "business_name", "service_area", "is_verified")},
        ),
    )

    add_fieldsets = UserAdmin.add_fieldsets + (
        ("ConstructGo Role", {"fields": ("role",)}),
    )

    list_display = (
        "username",
        "email",
        "role",
        "is_verified",
        "is_staff",
        "is_active",
    )

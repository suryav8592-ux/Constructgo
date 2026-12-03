from django.contrib import admin
from .models import Vehicle, VehicleCategory


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    exclude = ("document",)
    list_display = ("name", "category", "owner", "approved", "available")
    list_filter = ("category", "approved", "available")


admin.site.register(VehicleCategory)

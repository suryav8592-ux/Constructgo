
from django.urls import path
from .views import (
    CustomerVehicleDetailView,
    CustomerVehicleListView,
    CustomerNearbyVehicleListView,
    OwnerVehicleDocumentView,
    OwnerVehicleDetailView,
    OwnerVehicleListCreateView,
    VehicleCategoryListView,
)

urlpatterns = [
    path("categories/", VehicleCategoryListView.as_view(), name="vehicle-categories"),
    path("nearby/", CustomerNearbyVehicleListView.as_view(), name="customer-nearby-vehicles"),
    path("", CustomerVehicleListView.as_view(), name="customer-vehicles"),
    path("owner/", OwnerVehicleListCreateView.as_view(), name="owner-vehicles"),
    path(
        "owner/<int:pk>/",
        OwnerVehicleDetailView.as_view(),
        name="owner-vehicle-detail",
    ),
    path(
        "owner/<int:pk>/document/",
        OwnerVehicleDocumentView.as_view(),
        name="owner-vehicle-document",
    ),
    path("<int:pk>/", CustomerVehicleDetailView.as_view(), name="customer-vehicle-detail"),
]

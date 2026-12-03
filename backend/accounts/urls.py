

from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .admin_api import (
    AdminBookingListView,
    AdminCategoryDetailView,
    AdminCategoryListView,
    AdminOverviewView,
    AdminPaymentListView,
    AdminReportListView,
    AdminUserDetailView,
    AdminUserListView,
    AdminVehicleDetailView,
    AdminVehicleDocumentView,
    AdminVehicleListView,
    CreateReportView,
)
from .views import (
    AssistantChatView,
    NotificationListView,
    NotificationMarkAllReadView,
    NotificationMarkReadView,
    ProfileView,
    RegisterView,
)

urlpatterns = [
    # Customer registration
    path('register/', RegisterView.as_view(), name='register'),

    # Customer login
    path('login/', TokenObtainPairView.as_view(), name='login'),

    # Refresh access token
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('profile/', ProfileView.as_view(), name='profile'),
    path('notifications/', NotificationListView.as_view(), name='notifications-list'),
    path('notifications/<int:pk>/read/', NotificationMarkReadView.as_view(), name='notification-mark-read'),
    path('notifications/mark-all-read/', NotificationMarkAllReadView.as_view(), name='notifications-mark-all-read'),
    path("assistant/chat/", AssistantChatView.as_view(), name="assistant-chat"),
    path("reports/", CreateReportView.as_view(), name="create-report"),
    path("superuser/overview/", AdminOverviewView.as_view(), name="superuser-overview"),
    path("superuser/users/", AdminUserListView.as_view(), name="superuser-users"),
    path("superuser/users/<int:pk>/", AdminUserDetailView.as_view(), name="superuser-user-detail"),
    path("superuser/vehicles/", AdminVehicleListView.as_view(), name="superuser-vehicles"),
    path("superuser/vehicles/<int:pk>/", AdminVehicleDetailView.as_view(), name="superuser-vehicle-detail"),
    path("superuser/vehicles/<int:pk>/document/", AdminVehicleDocumentView.as_view(), name="superuser-vehicle-document"),
    path("superuser/categories/", AdminCategoryListView.as_view(), name="superuser-categories"),
    path("superuser/categories/<int:pk>/", AdminCategoryDetailView.as_view(), name="superuser-category-detail"),
    path("superuser/bookings/", AdminBookingListView.as_view(), name="superuser-bookings"),
    path("superuser/payments/", AdminPaymentListView.as_view(), name="superuser-payments"),
    path("superuser/reports/", AdminReportListView.as_view(), name="superuser-reports"),
    path("superuser/reports/<int:pk>/", AdminReportListView.as_view(), name="superuser-report-detail"),
]

from django.urls import path

from .views import (
    CustomerBookingCancelView,
    CustomerBookingListCreateView,
    CustomerBookingReviewView,
    CustomerPaymentCreateView,
    BookingLocationSharingView,
    OwnerBookingListView,
    OwnerDemoPayoutView,
    OwnerPaymentStatusView,
    OwnerBookingStatusView,
    RazorpayCreateOrderView,
    RazorpayVerifyPaymentView,
)

urlpatterns = [
    path(
        "<int:pk>/location/",
        BookingLocationSharingView.as_view(),
        name="booking-location",
    ),
    path("owner/", OwnerBookingListView.as_view(), name="owner-bookings"),
    path(
        "owner/demo-payouts/",
        OwnerDemoPayoutView.as_view(),
        name="owner-demo-payouts",
    ),
    path(
        "owner/<int:pk>/status/",
        OwnerBookingStatusView.as_view(),
        name="owner-booking-status",
    ),
    path(
        "owner/payments/<int:pk>/status/",
        OwnerPaymentStatusView.as_view(),
        name="owner-payment-status",
    ),
    path("", CustomerBookingListCreateView.as_view(), name="customer-bookings"),
    path(
        "<int:pk>/cancel/",
        CustomerBookingCancelView.as_view(),
        name="customer-booking-cancel",
    ),
    path(
        "<int:pk>/review/",
        CustomerBookingReviewView.as_view(),
        name="customer-booking-review",
    ),
    path(
        "<int:pk>/payment/",
        CustomerPaymentCreateView.as_view(),
        name="customer-booking-payment",
    ),
    path(
        "<int:pk>/razorpay/create-order/",
        RazorpayCreateOrderView.as_view(),
        name="booking-razorpay-create-order",
    ),
    path(
        "<int:pk>/razorpay/verify-payment/",
        RazorpayVerifyPaymentView.as_view(),
        name="booking-razorpay-verify-payment",
    ),
]

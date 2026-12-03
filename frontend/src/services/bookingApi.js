import { authenticatedFetch } from "./api";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export function getBookings() {
  return authenticatedFetch(`${API_BASE}/bookings/`);
}

export function createBooking(data) {
  return authenticatedFetch(`${API_BASE}/bookings/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function cancelBooking(id) {
  return authenticatedFetch(`${API_BASE}/bookings/${id}/cancel/`, {
    method: "POST",
  });
}

export function submitReview(id, data) {
  return authenticatedFetch(`${API_BASE}/bookings/${id}/review/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function reportBookingPayment(id, data) {
  return authenticatedFetch(`${API_BASE}/bookings/${id}/payment/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getBookingLocation(id) {
  return authenticatedFetch(`${API_BASE}/bookings/${id}/location/`);
}

export function updateBookingLocation(id, data) {
  return authenticatedFetch(`${API_BASE}/bookings/${id}/location/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function createRazorpayOrder(bookingId) {
  return authenticatedFetch(`${API_BASE}/bookings/${bookingId}/razorpay/create-order/`, {
    method: "POST",
  });
}

export function verifyRazorpayPayment(bookingId, paymentData) {
  return authenticatedFetch(`${API_BASE}/bookings/${bookingId}/razorpay/verify-payment/`, {
    method: "POST",
    body: JSON.stringify(paymentData),
  });
}


import { authenticatedFetch } from "./api";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export function getOwnerVehicles() {
  return authenticatedFetch(`${API_BASE}/vehicles/owner/`);
}

export function createOwnerVehicle(formData) {
  return authenticatedFetch(`${API_BASE}/vehicles/owner/`, { method: "POST", body: formData });
}

export function updateOwnerVehicle(id, formData) {
  return authenticatedFetch(`${API_BASE}/vehicles/owner/${id}/`, { method: "PATCH", body: formData });
}

export async function downloadOwnerVehicleDocument(id) {
  const token = localStorage.getItem("access_token");
  const response = await fetch(`${API_BASE}/vehicles/owner/${id}/document/`, {
    headers: token ? { Authorization: "Bearer " + token } : {},
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.detail || "Could not download this document.");
  }
  return response.blob();
}

export function getOwnerBookings() {
  return authenticatedFetch(`${API_BASE}/bookings/owner/`);
}

export function getOwnerDemoPayouts() {
  return authenticatedFetch(`${API_BASE}/bookings/owner/demo-payouts/`);
}

export function createOwnerDemoPayout() {
  return authenticatedFetch(`${API_BASE}/bookings/owner/demo-payouts/`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function updateOwnerBookingStatus(id, status) {
  return authenticatedFetch(`${API_BASE}/bookings/owner/${id}/status/`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function updateOwnerPaymentStatus(id, status, owner_note = "") {
  return authenticatedFetch(`${API_BASE}/bookings/owner/payments/${id}/status/`, {
    method: "PATCH",
    body: JSON.stringify({ status, owner_note }),
  });
}

export function updateOwnerProfile(data) {
  return authenticatedFetch(`${API_BASE}/accounts/profile/`, { method: "PATCH", body: JSON.stringify(data) });
}

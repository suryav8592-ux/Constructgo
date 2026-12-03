import { authenticatedFetch } from "./api";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
const ADMIN_URL = `${API_BASE}/accounts/superuser/`;

export function getAdminOverview() {
  return authenticatedFetch(`${ADMIN_URL}overview/`);
}

export function getAdminUsers(filters = {}) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  return authenticatedFetch(`${ADMIN_URL}users/?${query.toString()}`);
}

export function updateAdminUser(id, data) {
  return authenticatedFetch(`${ADMIN_URL}users/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

export function getAdminVehicles() {
  return authenticatedFetch(`${ADMIN_URL}vehicles/`);
}

export function updateAdminVehicle(id, data) {
  return authenticatedFetch(`${ADMIN_URL}vehicles/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

export async function downloadAdminVehicleDocument(id) {
  const token = localStorage.getItem("access_token");
  const response = await fetch(`${ADMIN_URL}vehicles/${id}/document/`, {
    headers: token ? { Authorization: "Bearer " + token } : {},
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.detail || "Could not download this document.");
  }
  return response.blob();
}

export function getAdminCategories() {
  return authenticatedFetch(`${ADMIN_URL}categories/`);
}

export function createAdminCategory(data) {
  return authenticatedFetch(`${ADMIN_URL}categories/`, { method: "POST", body: JSON.stringify(data) });
}

export function updateAdminCategory(id, data) {
  return authenticatedFetch(`${ADMIN_URL}categories/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

export function deleteAdminCategory(id) {
  return authenticatedFetch(`${ADMIN_URL}categories/${id}/`, { method: "DELETE" });
}

export function getAdminBookings() {
  return authenticatedFetch(`${ADMIN_URL}bookings/`);
}

export function getAdminPayments() {
  return authenticatedFetch(`${ADMIN_URL}payments/`);
}

export function getAdminReports() {
  return authenticatedFetch(`${ADMIN_URL}reports/`);
}

export function updateAdminReport(id, data) {
  return authenticatedFetch(`${ADMIN_URL}reports/${id}/`, { method: "PATCH", body: JSON.stringify(data) });
}

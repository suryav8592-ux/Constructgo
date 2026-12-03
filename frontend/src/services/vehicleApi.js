const API_URL = `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api"}/vehicles/`;

export async function getVehicles(filters = {}, customerLocation = null, radius = null) {
  if (customerLocation && customerLocation.latitude && customerLocation.longitude) {
    const payload = {
      ...filters,
      latitude: customerLocation.latitude,
      longitude: customerLocation.longitude,
    };
    if (radius !== undefined && radius !== null && radius !== "") {
      payload.radius = radius;
    }
    const response = await fetch(`${API_URL}nearby/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.detail || "Could not load nearby vehicles.");
    }
    return result;
  }

  // Standard category, keyword, and price search without requiring GPS
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  const response = await fetch(`${API_URL}?${query.toString()}`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.detail || "Could not load vehicles.");
  }
  return result;
}

export async function getVehicleById(id) {
  const response = await fetch(`${API_URL}${id}/`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.detail || "Could not load vehicle details.");
  }
  return result;
}

export async function getVehicleCategories() {
  const response = await fetch(`${API_URL}categories/`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.detail || "Could not load equipment categories.");
  }
  return result;
}

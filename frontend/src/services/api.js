const API_URL = `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api"}/accounts/`;

async function readResponse(response) {
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = [
      typeof result.detail === "string" ? result.detail : "",
      ...Object.values(result).flat().filter((value) => typeof value === "string"),
    ].filter(Boolean).join(" ");
    throw new Error(message || "The request could not be completed.");
  }
  return result;
}

export async function registerCustomer(data) {
  const response = await fetch(`${API_URL}register/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  return readResponse(response);
}

export async function loginCustomer(data) {
  const response = await fetch(`${API_URL}login/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const result = await readResponse(response);

  localStorage.setItem("access_token", result.access);
  localStorage.setItem("refresh_token", result.refresh);

  return result;
}

export async function refreshAccessToken() {
  const refreshToken = localStorage.getItem("refresh_token");
  if (!refreshToken) {
    throw new Error("No refresh token available. Please log in again.");
  }

  const response = await fetch(`${API_URL}token/refresh/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh: refreshToken }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access) {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    throw new Error("Your login session has expired. Please log in again.");
  }

  localStorage.setItem("access_token", data.access);
  if (data.refresh) {
    localStorage.setItem("refresh_token", data.refresh);
  }
  return data.access;
}

export async function authenticatedFetch(url, options = {}) {
  let token = localStorage.getItem("access_token");
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", "Bearer " + token);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response = await fetch(url, { ...options, headers });

  // If token is invalid or expired (401), automatically attempt refresh
  if (response.status === 401) {
    const errorBody = await response.clone().json().catch(() => ({}));
    if (
      errorBody.code === "token_not_valid" ||
      (typeof errorBody.detail === "string" && errorBody.detail.toLowerCase().includes("token"))
    ) {
      try {
        const freshToken = await refreshAccessToken();
        headers.set("Authorization", "Bearer " + freshToken);
        response = await fetch(url, { ...options, headers });
      } catch (refreshError) {
        throw new Error("Your login session has expired. Please log in again.");
      }
    }
  }

  return readResponse(response);
}

export function getProfile() {
  return authenticatedFetch(`${API_URL}profile/`);
}

export function updateProfile(data) {
  return authenticatedFetch(`${API_URL}profile/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function getNotifications() {
  return authenticatedFetch(`${API_URL}notifications/`);
}

export function markNotificationRead(id) {
  return authenticatedFetch(`${API_URL}notifications/${id}/read/`, {
    method: "POST",
  });
}

export function markAllNotificationsRead() {
  return authenticatedFetch(`${API_URL}notifications/read-all/`, {
    method: "POST",
  });
}


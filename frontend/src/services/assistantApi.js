import { authenticatedFetch } from "./api";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export function sendAssistantMessage(messages) {
  return authenticatedFetch(`${API_BASE}/accounts/assistant/chat/`, {
    method: "POST",
    body: JSON.stringify({ messages }),
  });
}

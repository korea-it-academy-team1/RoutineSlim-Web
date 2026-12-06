import { apiRequest } from "../../../shared/api/apiClient";

export function scanReceipt(file) {
  const body = new FormData();
  body.append("image", file);
  return apiRequest("/api/v1/subscriptions/scan", { method: "POST", body });
}

export function saveSubscriptionFromReceipt(body, existingId = null) {
  const suffix = existingId ? `/${encodeURIComponent(existingId)}` : "";
  return apiRequest("/api/v1/subscriptions" + suffix, {
    method: existingId ? "PUT" : "POST",
    receiptDraft: true,
    body,
  });
}

import { apiRequest } from "../../../shared/api/apiClient";

export function scanReceipt(file) {
  const body = new FormData();
  body.append("image", file);
  return apiRequest("/api/v1/subscriptions/scan", { method: "POST", body });
}

export function createSubscriptionFromReceipt(body) {
  return apiRequest("/api/v1/subscriptions", { method: "POST", receiptDraft: true, body });
}

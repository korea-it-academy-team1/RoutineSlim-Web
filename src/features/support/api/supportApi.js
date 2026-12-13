import { apiRequest } from "../../../shared/api/apiClient";

export function createInquiry(form) {
  return apiRequest("/api/v1/support/inquiries", {
    method: "POST",
    body: form,
  });
}

export function deleteInquiry(x) {
  return apiRequest("/api/v1/support/inquiries/" + x.id, { method: "DELETE" });
}

export function getSupportPath(tab, user) {
  return tab === "inquiries" && !user ? null : "/api/v1/support/" + tab;
}

export function getNoticePath(id) {
  return `/api/v1/support/notices/${encodeURIComponent(id)}`;
}

export function getChatHistoryPath(page) {
  return `/inquiry/history?page=${page}`;
}

export function askChatbot(question) {
  return apiRequest("/inquiry/chat", {
    method: "POST",
    body: { messages: [{ role: "user", content: question }] },
  });
}

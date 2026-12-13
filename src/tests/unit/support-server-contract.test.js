import { afterEach, expect, it, vi } from "vitest";
import { apiRequest } from "../../shared/api/apiClient";
import { storeMemberSession, clearMemberSession } from "../../shared/api/server/memberSession";

const memberId = "12345678-1234-1234-1234-123456789012";
const response = (data, status = 200) => new Response(JSON.stringify(data), { status });

afterEach(() => {
  clearMemberSession();
  vi.unstubAllGlobals();
});

it("loads published notices and FAQ as a guest", async () => {
  const fetch = vi.fn().mockImplementation(() => response([]));
  vi.stubGlobal("fetch", fetch);
  for (const path of [
    "/api/v1/support/notices",
    "/api/v1/support/notices/1",
    "/api/v1/support/faqs",
  ]) {
    await apiRequest(path);
    expect(fetch).toHaveBeenLastCalledWith(path, {
      method: "GET",
      credentials: "omit",
      headers: { Accept: "application/json" },
    });
  }
});

it("uses the same Bearer authentication as the app when reading support content", async () => {
  const fetch = vi.fn().mockImplementation(() => response([]));
  vi.stubGlobal("fetch", fetch);
  storeMemberSession(memberId, false, {
    accessToken: "access-token",
    refreshToken: "refresh-token",
  });
  for (const path of [
    "/api/v1/support/notices",
    "/api/v1/support/notices/1",
    "/api/v1/support/faqs",
  ]) {
    await apiRequest(path);
    expect(fetch.mock.lastCall[1].headers.Authorization).toBe("Bearer access-token");
    expect(fetch.mock.lastCall[1].headers).not.toHaveProperty("X-Member-Id");
  }
});

it("keeps the member session when admin content is forbidden", async () => {
  storeMemberSession(memberId, false);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response({ detail: "관리자만 사용할 수 있습니다." }, 403))
    .mockResolvedValueOnce(response({ admin: false }));
  vi.stubGlobal("fetch", fetch);
  await expect(apiRequest("/api/v1/admin/content/notice")).rejects.toMatchObject({ status: 403 });
  await expect(apiRequest("/api/v1/community/moderation")).resolves.toEqual({ admin: false });
  expect(fetch.mock.calls[1][1].headers["X-Member-Id"]).toBe(memberId);
});

it("forwards the chatbot pagination and message to the member endpoints", async () => {
  const fetch = vi.fn().mockImplementation(() => response({}));
  vi.stubGlobal("fetch", fetch);
  storeMemberSession(memberId, false);
  const historyPath = "/inquiry/history?page=2";
  await apiRequest(historyPath);
  const body = { messages: [{ role: "user", content: "질문" }] };
  await apiRequest("/inquiry/chat", { method: "POST", body });
  expect(fetch.mock.calls[0][0]).toBe(historyPath);
  expect(fetch.mock.calls[1][0]).toBe("/inquiry/chat");
  expect(fetch.mock.calls[1][1]).toMatchObject({
    method: "POST",
    body: JSON.stringify(body),
    headers: { "X-Member-Id": memberId, "Content-Type": "application/json" },
  });
});

import React from "react";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import App from "../../app/App";
import { apiRequest } from "../../shared/api/apiClient";
vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("../../shared/lib/format", async () => {
  const actual = await vi.importActual("../../shared/lib/format");
  return { ...actual, getTodayDate: () => "2026-10-24" };
});
beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  cleanup();
  apiRequest.mockReset();
  window.history.replaceState({}, "", "/");
});
function api(path) {
  if (path === "/api/me") return { id: "member" };
  if (path.endsWith("/moderation")) return { admin: true };
  if (path.includes("/setting-")) return { json: "7" };
  if (path.includes("/expenses/summary"))
    return {
      monthlyTotal: 0,
      annualTotal: 0,
      subscriptionCount: 0,
      byCategory: {},
    };
  if (path.includes("/savings/summary")) return { annualPotentialSavings: 0 };
  if (path.includes("/reports/monthly"))
    return {
      total: 0,
      previousTotal: 0,
      hasPrevious: false,
      paymentCount: 0,
      categories: [],
      history: [],
    };
  if (path.includes("/goals?")) return { goal: null, entries: [], saved: 0, percent: 0 };
  if (path.endsWith("/activity/me")) return { posts: [], comments: [], likes: [] };
  if (path.endsWith("/admin/overview"))
    return { members: 1, posts: 0, reports: 0, openInquiries: 0 };
  if (path.includes("/admin/members")) return { content: [], total: 0 };
  return [];
}
it("all new pages are reachable through the actual app navigation", async () => {
  vi.stubEnv("VITE_API_MODE", "original");
  apiRequest.mockImplementation(async (path) => api(path));
  render(<App />);
  await screen.findByRole("heading", { name: "내 구독 한눈에 보기" });
  for (const [label, title] of [
    ["무료체험 관리", "무료체험 관리"],
    ["월간 결산", "월간 결산"],
    ["구독 비교", "구독 비교"],
    ["절약 목표 · 챌린지", "절약 목표 · 챌린지"],
    ["내 활동", "내 활동"],
    ["고객센터", "고객센터"],
    ["알림센터", "알림센터"],
    ["관리자 대시보드", "관리자 대시보드"],
  ]) {
    fireEvent.click(screen.getAllByRole("button", { name: label, exact: true })[0]);
    await screen.findByRole("heading", { name: title, level: 1 });
  }
  fireEvent.click(screen.getByRole("button", { name: "서비스 소개", exact: true }));
  await screen.findByRole("heading", { name: /흩어진 구독은 한곳에/ });
  expect(screen.queryByRole("alert")).toBeNull();
});
it("guests can open the public introduction and customer center", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/me") throw Error("Unauthorized");
    if (path.endsWith("/providers")) return {};
    return [];
  });
  render(<App />);
  await screen.findByRole("heading", { name: "로그인", exact: true });
  fireEvent.click(screen.getByRole("button", { name: "서비스 소개" }));
  await screen.findByRole("heading", { name: /흩어진 구독은 한곳에/ });
  fireEvent.click(screen.getAllByRole("button", { name: "고객센터", exact: true })[0]);
  await screen.findByRole("heading", { name: "고객센터", level: 1 });
  expect(screen.getByRole("button", { name: "로그인 후 문의하기" })).toBeTruthy();
});

it("searches pages by feature name and goes straight to the matching screen", async () => {
  apiRequest.mockImplementation(async (path) => api(path));
  render(<App />);
  await screen.findByRole("heading", { name: "내 구독 한눈에 보기" });
  fireEvent.click(screen.getByRole("button", { name: "화면 찾기" }));
  const dialog = within(screen.getByRole("dialog", { name: "화면 찾기" }));
  fireEvent.change(dialog.getByRole("searchbox"), { target: { value: "공지사항" } });
  expect(dialog.queryByRole("button", { name: "구독 비교" })).toBeNull();
  fireEvent.click(dialog.getByRole("button", { name: "고객센터" }));
  await screen.findByRole("heading", { name: "고객센터", level: 1 });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("resumes the requested protected page after signing in", async () => {
  window.history.replaceState({}, "", "/#payments/2026-11");
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/me") throw Error("Unauthorized");
    if (path === "/api/login") return { id: "member" };
    return api(path);
  });
  render(<App />);
  await screen.findByRole("heading", { name: "로그인", exact: true });
  fireEvent.change(screen.getByLabelText("아이디"), { target: { value: "member" } });
  fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "로그인", exact: true }));
  await screen.findByRole("heading", { name: "결제 내역", level: 1 });
  expect(screen.getByLabelText("결제 조회 월").value).toBe("2026-11");
});

it("opens the calendar with the selected upcoming payment date", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/reminders")
      return [
        {
          subscriptionId: "sub",
          name: "결제 예정 구독",
          date: "2026-10-28",
          daysUntil: 4,
          amount: 9900,
        },
      ];
    if (path.includes("/calendar/events"))
      return [
        {
          subscriptionId: "sub",
          name: "결제 예정 구독",
          date: "2026-10-28",
          amount: 9900,
          projected: true,
        },
      ];
    return api(path);
  });
  render(<App />);
  const reminder = await screen.findByRole("button", { name: /결제 예정 구독/ });
  fireEvent.click(reminder);
  await screen.findByRole("heading", { name: "10월 28일 결제 일정" });
  expect(
    (await screen.findByRole("button", { name: /10월 28일 결제 1건/ })).getAttribute(
      "aria-pressed",
    ),
  ).toBe("true");
});

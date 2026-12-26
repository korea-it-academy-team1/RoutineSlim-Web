import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import DashboardPage from "../../features/dashboard/pages/DashboardPage";
import { apiRequest } from "../../shared/api/apiClient";
vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("../../shared/lib/format", async () => {
  const actual = await vi.importActual("../../shared/lib/format");
  return { ...actual, getTodayDate: () => "2026-11-05" };
});
afterEach(() => {
  cleanup();
  apiRequest.mockReset();
  vi.useRealTimers();
});
const subscription = {
  id: "uuid",
  name: "실제 등록 구독",
  category: "영상",
  amount: 12000,
  cycle: "monthly",
  status: "active",
};
it("keeps available subscriptions visible when another dashboard API fails", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/subscriptions") return [subscription];
    throw new Error("지원되지 않음");
  });
  render(<DashboardPage navigate={() => {}} />);
  await screen.findByText("실제 등록 구독");
  expect(screen.getByRole("alert").textContent).toContain("일부 정보");
  expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  expect(screen.queryByText("0원")).toBeNull();
  expect(screen.getByText("1개")).toBeTruthy();
});
it("reloads partial data and clears the warning once all APIs recover", async () => {
  let failing = true;
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/subscriptions") return [subscription];
    if (failing) throw new Error("임시 오류");
    if (path.includes("/expenses/"))
      return { monthlyTotal: 12000, annualTotal: 144000, subscriptionCount: 1 };
    if (path.includes("/savings/")) return { annualPotentialSavings: 0 };
    return { history: [] };
  });
  render(<DashboardPage navigate={() => {}} />);
  await screen.findByRole("alert");
  failing = false;
  fireEvent.click(screen.getByRole("button", { name: "다시 불러오기" }));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  expect(screen.getByText("144,000원")).toBeTruthy();
});
it("distinguishes a failed subscription read from a genuine empty list", async () => {
  apiRequest.mockRejectedValue(new Error("조회 실패"));
  render(<DashboardPage navigate={() => {}} />);
  await screen.findByText("구독 목록을 불러오지 못했습니다.");
  expect(screen.queryByText("첫 구독을 등록해보세요")).toBeNull();
});

it("removes canceled subscriptions when a web change has been saved", async () => {
  let saved = subscription;
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/subscriptions") return [saved];
    if (path.includes("/expenses/")) {
      return saved.status === "canceled"
        ? { monthlyTotal: 0, annualTotal: 0, subscriptionCount: 0 }
        : { monthlyTotal: saved.amount, annualTotal: saved.amount * 12, subscriptionCount: 1 };
    }
    if (path.includes("/savings/")) return { annualPotentialSavings: 0 };
    return { history: [] };
  });
  render(<DashboardPage navigate={() => {}} />);
  await screen.findByText(subscription.name);

  saved = { ...saved, name: "수정한 구독", amount: 16000 };
  fireEvent(window, new Event("routineslim:subscriptions"));
  await screen.findByText(saved.name);
  expect(screen.getByText("192,000원")).toBeTruthy();

  saved = { ...saved, status: "canceled" };
  fireEvent(window, new Event("routineslim:subscriptions"));
  await screen.findByText("0개");
  expect(screen.queryByText(saved.name)).toBeNull();
});

it("opens a selected month's records and refreshes only the current month's amount", async () => {
  vi.useFakeTimers();
  const navigate = vi.fn();
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/subscriptions") return [subscription];
    if (path.includes("/expenses/")) return { monthlyTotal: 12000 };
    if (path.includes("/savings/")) return {};
    if (path.includes("/payments/summary")) return { total: 8000 };
    return {
      history: [
        { month: "2026-10", amount: 12000 },
        { month: "2026-11", amount: 0 },
      ],
    };
  });
  render(<DashboardPage navigate={navigate} />);
  await act(async () => {});
  fireEvent.click(screen.getByRole("button", { name: "2026-10 청구 기록 12,000원 보기" }));
  expect(navigate).toHaveBeenCalledWith("payments", "2026-10");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30000);
  });
  expect(screen.getByText("11월 청구 기록 합계 · 8,000원")).toBeTruthy();
  expect(apiRequest.mock.calls.filter(([path]) => path.includes("/reports/monthly"))).toHaveLength(
    1,
  );
  expect(apiRequest).toHaveBeenCalledWith("/api/v1/payments/summary?month=2026-11");
});

it("keeps recorded charges, upcoming payments, and overdue unrecorded amounts separate", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/subscriptions") return [];
    if (path.includes("/expenses/") || path.includes("/savings/")) return {};
    if (path.includes("/calendar/events")) {
      return [
        { date: "2026-11-01", amount: 29700, projected: false },
        { date: "2026-11-10", amount: 5000, projected: true },
        { date: "2026-11-03", amount: 3000, projected: true },
      ];
    }
    return { history: [{ month: "2026-11", amount: 29700 }] };
  });
  render(<DashboardPage navigate={() => {}} />);
  await screen.findByRole("button", { name: "2026-11 청구 기록 29,700원, 결제 예정 5,000원 보기" });
  expect(screen.getByText("11월 청구 기록 합계 · 29,700원")).toBeTruthy();
  expect(screen.getByText("2026-11-05까지 청구 기록 없음 · 3,000원 별도")).toBeTruthy();
});

it("shows the subscription saved from a receipt first", async () => {
  const others = Array.from({ length: 8 }, (_, index) => ({
    ...subscription,
    id: `other-${index}`,
    name: `다른 구독 ${index}`,
  }));
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/subscriptions")
      return [...others, { ...subscription, id: "saved", name: "넷플릭스" }];
    return { history: [] };
  });
  render(<DashboardPage navigate={() => {}} savedId="saved" />);
  await screen.findByText("넷플릭스 구독을 저장했습니다.", { exact: false });
  expect(screen.getAllByRole("row")[1].textContent).toContain("넷플릭스");
});

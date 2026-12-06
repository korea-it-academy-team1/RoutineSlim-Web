import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import PaymentHistoryPage from "../../features/payments/pages/PaymentHistoryPage";
import { apiRequest } from "../../shared/api/apiClient";
vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("../../shared/lib/format", async () => {
  const actual = await vi.importActual("../../shared/lib/format");
  return { ...actual, getTodayDate: () => "2026-11-29" };
});
afterEach(() => {
  cleanup();
  apiRequest.mockReset();
});
it("hides the previous month's rows and export while the next month loads or fails", async () => {
  let failOctober;
  const october = new Promise((_, reject) => {
    failOctober = reject;
  });
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/payments?month=2026-11")
      return [{ id: "one", description: "11월 구독", amount: 12000, paidOn: "2026-11-01" }];
    if (path === "/api/v1/payments?month=2026-10") return october;
    return { history: [] };
  });
  render(<PaymentHistoryPage />);
  await screen.findByText("11월 구독");
  fireEvent.change(screen.getByLabelText("결제 조회 월"), { target: { value: "2026-10" } });
  expect(screen.queryByText("11월 구독")).toBeNull();
  expect(screen.getByRole("button", { name: "CSV 내보내기" }).disabled).toBe(true);
  await act(async () => failOctober(new Error("조회 실패")));
  expect(screen.getByRole("alert").textContent).toBe("조회 실패");
  expect(screen.getByRole("button", { name: "다시 불러오기" })).toBeTruthy();
  expect(screen.queryByText("해당 월의 결제 내역이 없습니다.")).toBeNull();
});

it("opens the selected bar's payment rows in the existing monthly details and keeps the chart range", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/reports/monthly?month=2026-11") {
      return {
        history: [
          { month: "2026-10", amount: 14900 },
          { month: "2026-11", amount: 0 },
        ],
      };
    }
    if (path === "/api/v1/payments?month=2026-10")
      return [{ id: "bill", description: "유튜브 프리미엄", amount: 14900, paidOn: "2026-10-10" }];
    if (path.startsWith("/api/v1/calendar/events?"))
      return [
        {
          subscriptionId: "next",
          name: "넷플릭스",
          date: "2026-11-30",
          amount: 17000,
          projected: true,
        },
      ];
    return [];
  });
  render(<PaymentHistoryPage />);

  const october = await screen.findByRole("button", { name: "2026-10 청구 기록 14,900원 보기" });
  await screen.findByText("넷플릭스");
  fireEvent.click(october);

  expect(await screen.findByText("유튜브 프리미엄")).toBeTruthy();
  expect(screen.getByText("2026-10-10")).toBeTruthy();
  expect(screen.getByLabelText("결제 조회 월").value).toBe("2026-10");
  expect(october.getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByText("넷플릭스")).toBeNull();
  expect(apiRequest).not.toHaveBeenCalledWith("/api/v1/reports/monthly?month=2026-10");
  fireEvent.click(
    screen.getByRole("button", { name: "2026-11 청구 기록 0원, 결제 예정 17,000원 보기" }),
  );
  expect(await screen.findByText("넷플릭스")).toBeTruthy();
});

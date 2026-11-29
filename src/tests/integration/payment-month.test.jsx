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

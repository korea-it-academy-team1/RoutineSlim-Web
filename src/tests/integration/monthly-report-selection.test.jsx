import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import MonthlyReportPage from "../../features/reports/pages/MonthlyReportPage";
import { apiRequest } from "../../shared/api/apiClient";
import { categoryColor } from "../../shared/lib/spendingCategories";

vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("../../shared/lib/format", async () => {
  const actual = await vi.importActual("../../shared/lib/format");
  return { ...actual, getTodayDate: () => "2026-12-05" };
});

afterEach(() => {
  cleanup();
  apiRequest.mockReset();
});

it("shows amounts and category colors for the selected bar without losing later months", async () => {
  const november = { month: "2026-11", amount: 10000 };
  const december = { month: "2026-12", amount: 0 };
  apiRequest.mockImplementation(async (path) => {
    if (path.endsWith("2026-11"))
      return {
        total: 10000,
        paymentCount: 2,
        history: [november],
        categories: [
          { category: "영상", amount: 7500 },
          { category: "음악", amount: 2500 },
        ],
      };
    return { total: 0, paymentCount: 0, history: [november, december], categories: [] };
  });

  render(<MonthlyReportPage />);
  const bar = await screen.findByRole("button", { name: "2026-11 청구 기록 10,000원 보기" });
  fireEvent.click(bar);
  const details = screen.getByRole("region", { name: "2026년 11월 카테고리별 지출" });
  const videoAmount = await within(details).findByText(/7,500원/);
  const video = videoAmount.closest("li");
  expect(video.textContent).toContain("영상");
  expect(video.textContent).toContain("75%");
  const dot = document.createElement("i");
  dot.style.background = categoryColor("영상");
  expect(video.querySelector("i").style.background).toBe(dot.style.background);
  expect(
    within(details)
      .getByText(/2,500원/)
      .closest("li").textContent,
  ).toContain("25%");
  expect(bar.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByLabelText("결산 월").value).toBe("2026-11");
  fireEvent.click(screen.getByRole("button", { name: "2026-12 청구 기록 0원 보기" }));
  const decemberDetails = screen.getByRole("region", { name: "2026년 12월 카테고리별 지출" });
  expect(
    await within(decemberDetails).findByText("선택한 달의 결제 기록이 없습니다."),
  ).toBeTruthy();
});

it("does not present an unfinished month as a final decrease", async () => {
  apiRequest.mockImplementation(async (path) => ({
    total: 1000,
    previousTotal: 5000,
    difference: -4000,
    hasPrevious: true,
    paymentCount: 1,
    history: [{ month: path.slice(-7), amount: 1000 }],
    categories: [],
  }));

  render(<MonthlyReportPage />);
  expect(
    await screen.findByText("아직 이번 달이 끝나지 않았어요. 지금까지 지난달보다 4,000원 적어요."),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText("결산 월"), { target: { value: "2026-11" } });
  expect(await screen.findByText("지난달보다 4,000원 줄었어요.")).toBeTruthy();
});

import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SavingsScenario from "../../features/savings/components/SavingsScenario";
import SubscriptionComparisonPage from "../../features/subscriptions/pages/SubscriptionComparisonPage";
import PaymentCalendarPage from "../../features/payments/pages/PaymentCalendarPage";
import { apiRequest } from "../../shared/api/apiClient";
import { downloadFile } from "../../shared/lib/downloadFile";
vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("../../shared/lib/downloadFile", () => ({ downloadFile: vi.fn() }));
vi.mock("../../shared/lib/format", async () => {
  const actual = await vi.importActual("../../shared/lib/format");
  return { ...actual, getTodayDate: () => "2026-11-29" };
});
beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  vi.clearAllMocks();
});
it("simulates choices and exports only the selected rows without saving subscriptions", () => {
  render(
    <SavingsScenario
      subscriptions={[
        { id: 1, name: "영상", amount: 10000, cycle: "monthly", status: "active" },
        { id: 2, name: "음악", amount: 5000, cycle: "monthly", status: "active" },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("checkbox", { name: /영상 비용 제외/ }));
  fireEvent.change(screen.getByLabelText("시뮬레이션 기간"), { target: { value: "3" } });
  expect(screen.getByText("30,000원")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "시뮬레이션 CSV 내보내기" }));
  const csv = downloadFile.mock.calls[0][1];
  expect(csv).toContain('"영상","10000","30000"');
  expect(csv).not.toContain("음악");
  expect(apiRequest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "선택 초기화" }));
  expect(screen.getByRole("checkbox", { name: /영상 비용 제외/ }).checked).toBe(false);
});
it("shows plans without timestamps and filters/sorts their real prices", async () => {
  apiRequest.mockImplementation(async (path) =>
    path.endsWith("selection")
      ? []
      : [
          {
            id: 1,
            service: "Video",
            plan: "Annual",
            category: "영상",
            amount: 12000,
            cycle: "yearly",
            features: ["HD"],
          },
          {
            id: 2,
            service: "Music",
            plan: "Weekly",
            category: "음악",
            amount: 1200,
            cycle: "weekly",
            features: [],
          },
        ],
  );
  render(<SubscriptionComparisonPage />);
  await screen.findByText("Annual");
  expect(screen.getAllByText("정보 수정일 정보 없음")).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("정렬"), { target: { value: "price-desc" } });
  expect(
    within(screen.getByRole("region", { name: "구독 선택" })).getAllByRole("heading", {
      level: 2,
    })[0].textContent,
  ).toBe("Weekly");
  fireEvent.change(screen.getByLabelText("요금제 검색"), { target: { value: "HD" } });
  expect(screen.queryByText("Weekly")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "비교에 추가" }));
  const comparison = screen.getByRole("table");
  expect(within(comparison).getByText("1,000원")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "비교표 CSV 내보내기" }));
  expect(downloadFile.mock.calls[0][1]).toContain('"Video","Annual","1000","12000"');
  expect(apiRequest.mock.calls.every(([, options]) => !options?.method)).toBe(true);
});
it("exports the whole selected month as calendar events after loading", async () => {
  apiRequest.mockResolvedValue([
    { subscriptionId: "s", name: "영상", category: "영상", amount: 9900, date: "2026-11-20" },
  ]);
  render(<PaymentCalendarPage />);
  const button = screen.getByRole("button", { name: "캘린더 파일 내보내기 (.ics)" });
  expect(button.disabled).toBe(true);
  await screen.findByText(
    (_, node) =>
      node?.matches("p.muted") &&
      node.textContent.includes("2026-11-20 · 영상 · 결제일 경과 · 청구 기록 없음"),
  );
  fireEvent.click(button);
  expect(downloadFile).toHaveBeenCalledTimes(1);
  expect(downloadFile.mock.calls[0][1]).toContain("DTSTART;VALUE=DATE:20261120");
  expect(apiRequest).toHaveBeenCalledTimes(1);
});

it("does not display an unknown plan price as a free subscription", async () => {
  apiRequest.mockImplementation(async (path) =>
    path.endsWith("selection")
      ? []
      : [
          {
            id: "unknown",
            service: "확인 필요",
            plan: "요금 미등록",
            category: "영상",
            amount: null,
            cycle: "monthly",
          },
        ],
  );
  render(<SubscriptionComparisonPage />);
  await screen.findByText("요금 정보 없음");
  expect(screen.queryByText("0원")).toBeNull();
});

it("shows the whole month's recorded and remaining amounts beneath the calendar", async () => {
  apiRequest.mockResolvedValue([
    { date: "2026-11-15", amount: 29700, projected: false },
    { date: "2026-11-30", amount: 22000, projected: true },
    { date: "2026-11-29", amount: 1000, projected: true },
    { date: "2026-11-20", amount: 55000, projected: true },
  ]);
  render(<PaymentCalendarPage />);
  const summary = screen.getByRole("region", { name: "11월 총지출 예상액" });
  await within(summary).findByText("107,700원");
  expect(within(summary).getByText("29,700원")).toBeTruthy();
  expect(within(summary).getByText("22,000원")).toBeTruthy();
  expect(within(summary).getByText(/청구 기록이 없는 56,000원/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "11월 15일 결제 1건" }));
  expect(within(summary).getByText("107,700원")).toBeTruthy();
});

it("marks Korean holidays and both weekend days in the payment calendar", async () => {
  apiRequest.mockResolvedValue([]);
  render(<PaymentCalendarPage />);
  fireEvent.change(screen.getByLabelText("조회 월"), { target: { value: "2026-02" } });
  const holiday = await screen.findByRole("button", { name: /2월 17일 결제 0건 · 설날$/ });
  expect(holiday.classList.contains("calendar-red-day")).toBe(true);
  expect(holiday.querySelector(".calendar-day-label").textContent).toBe("설날");
  expect(
    screen.getByRole("button", { name: "2월 7일 결제 0건" }).classList.contains("calendar-red-day"),
  ).toBe(true);
  expect(
    screen.getByRole("button", { name: "2월 8일 결제 0건" }).classList.contains("calendar-red-day"),
  ).toBe(true);
  fireEvent.change(screen.getByLabelText("조회 월"), { target: { value: "2026-03" } });
  expect(await screen.findByRole("button", { name: /3월 2일 결제 0건 · 대체공휴일/ })).toBeTruthy();
});

it("loads holidays beyond the installed years and refreshes them when the calendar regains focus", async () => {
  apiRequest.mockResolvedValue([]);
  let names = ["성탄절"];
  fetch.mockImplementation(async (url) => {
    if (url.endsWith("/2028.json")) {
      return { ok: true, json: async () => ({ "2028-12-25": names }) };
    }
    return { ok: false, status: 404 };
  });
  render(<PaymentCalendarPage />);
  fireEvent.change(screen.getByLabelText("조회 월"), { target: { value: "2028-12" } });
  await screen.findByRole("button", { name: "12월 25일 결제 0건 · 성탄절" });
  names = ["성탄절", "추가 공휴일"];
  fireEvent.focus(window);
  await screen.findByRole("button", { name: "12월 25일 결제 0건 · 성탄절, 추가 공휴일" });
  expect(fetch.mock.calls.every(([, options]) => options.credentials === "omit")).toBe(true);
});

it("shows future estimate data as preliminary when there is no published year yet", async () => {
  apiRequest.mockResolvedValue([]);
  fetch.mockImplementation(async (url) => {
    if (url.endsWith("/2029/KR")) {
      return {
        ok: true,
        json: async () => [
          {
            date: "2029-12-25",
            localName: "크리스마스",
            countryCode: "KR",
            global: true,
            types: ["Public"],
          },
        ],
      };
    }
    return { ok: false, status: 404 };
  });
  render(<PaymentCalendarPage />);
  fireEvent.change(screen.getByLabelText("조회 월"), { target: { value: "2029-12" } });
  await screen.findByText(/잠정 공휴일 일정입니다/);
  const christmas = await screen.findByRole("button", { name: "12월 25일 결제 0건 · 성탄절" });
  fireEvent.click(christmas);
  expect(
    within(screen.getByRole("region", { name: "12월 25일 결제 일정" })).getByText("성탄절"),
  ).toBeTruthy();
});

it("filters payment events and returns to the current day and all filters", async () => {
  apiRequest.mockResolvedValue([
    {
      date: "2026-11-29",
      subscriptionId: "today",
      name: "청구된 구독",
      amount: 8000,
      projected: false,
    },
    {
      date: "2026-11-30",
      subscriptionId: "future",
      name: "예정된 구독",
      amount: 2000,
      projected: true,
    },
  ]);
  render(<PaymentCalendarPage />);
  await screen.findByRole("button", { name: "11월 29일 결제 1건" });
  fireEvent.click(screen.getByRole("button", { name: "결제 예정", exact: true }));
  expect(screen.getByRole("button", { name: "11월 29일 결제 0건" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "11월 30일 결제 1건" }));
  expect(
    within(screen.getByRole("region", { name: "11월 30일 결제 일정" })).getByText("필터 적용 합계"),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "오늘로 이동" }));
  expect(
    screen.getByRole("button", { name: "11월 29일 결제 1건" }).getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    within(screen.getByRole("region", { name: "11월 29일 결제 일정" })).getByText("결제 합계"),
  ).toBeTruthy();
});

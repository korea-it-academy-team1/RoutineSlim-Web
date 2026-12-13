import React from "react";
import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import { apiRequest } from "../../shared/api/apiClient";
import PaymentCalendarPage from "../../features/payments/pages/PaymentCalendarPage";
import SubscriptionsPage from "../../features/subscriptions/pages/SubscriptionsPage";
import LoginPage from "../../features/auth/pages/LoginPage";
import CommunityPage from "../../features/community/pages/CommunityPage";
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
  vi.restoreAllMocks();
  apiRequest.mockReset();
});
it("calendar date selection filters real events and month navigation reloads data", async () => {
  apiRequest.mockResolvedValue([
    {
      subscriptionId: 1,
      name: "Music",
      date: "2026-10-24",
      amount: 1000,
      category: "음악",
    },
  ]);
  render(<PaymentCalendarPage />);
  await screen.findByRole("button", { name: "10월 24일 결제 1건" });
  fireEvent.click(screen.getByRole("button", { name: "10월 25일 결제 0건" }));
  await screen.findByText("선택한 날짜의 결제 항목이 없습니다.");
  fireEvent.click(screen.getByText("전체 일정"));
  await screen.findByRole("heading", { name: "결제 목록" });
  fireEvent.click(screen.getByRole("button", { name: "다음 달" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/api/v1/calendar/events?year=2026&month=11"),
  );
});
it("subscription table searches and opens details without changing records", async () => {
  apiRequest.mockResolvedValue([
    {
      id: 1,
      name: "Music",
      category: "음악",
      amount: 1000,
      cycle: "monthly",
      day: 1,
      status: "active",
    },
    {
      id: 2,
      name: "Video",
      category: "영상",
      amount: 2000,
      cycle: "monthly",
      day: 2,
      status: "active",
    },
  ]);
  const open = vi.fn();
  render(<SubscriptionsPage onDetails={open} />);
  await screen.findByText("Music");
  fireEvent.change(screen.getByLabelText("구독 검색"), {
    target: { value: "Music" },
  });
  expect(screen.queryByText("Video")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "상세" }));
  expect(open).toHaveBeenCalledWith(1);
});
it("groups recovery, normal login, social login and signup in the redesigned login screen", () => {
  vi.stubEnv("VITE_API_MODE", "original");
  render(<LoginPage onLogin={() => {}} />);
  expect(screen.getByRole("heading", { name: "로그인" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: /흩어진 구독을/ })).toBeTruthy();
  const recovery = screen.getByRole("navigation", { name: "계정 찾기" });
  expect(within(recovery).getByRole("button", { name: "아이디 찾기" })).toBeTruthy();
  expect(within(recovery).getByRole("button", { name: "비밀번호 찾기" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "회원가입", exact: true })).toBeTruthy();
  expect(screen.getByText("또는 간편 로그인")).toBeTruthy();
  expect(apiRequest).not.toHaveBeenCalled();
});
it("composer persists toolbar formatting through the existing post API", async () => {
  vi.stubEnv("VITE_API_MODE", "original");
  apiRequest.mockResolvedValue([]);
  render(<CommunityPage user="user" />);
  fireEvent.click(screen.getByRole("button", { name: /글쓰기/ }));
  fireEvent.change(screen.getByPlaceholderText("제목"), {
    target: { value: "Formatted post" },
  });
  const area = screen.getByPlaceholderText("내용을 입력하세요");
  fireEvent.change(area, { target: { value: "Text" } });
  area.setSelectionRange(0, 4);
  fireEvent.click(screen.getByRole("button", { name: "굵게" }));
  expect(area.value).toBe("**Text**");
  fireEvent.click(screen.getByRole("button", { name: "글 작성" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/api/v1/community/posts", {
      method: "POST",
      body: {
        title: "Formatted post",
        content: "**Text**",
        category: "자유",
        images: [],
        tags: [],
      },
    }),
  );
});

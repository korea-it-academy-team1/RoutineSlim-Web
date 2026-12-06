import SubscriptionCleanupList from "../../features/savings/components/SubscriptionCleanupList";
import { storeMemberSession, clearMemberSession } from "../../shared/api/server/memberSession";
import React from "react";
import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import { apiRequest } from "../../shared/api/apiClient";
import SubscriptionEditor from "../../features/subscriptions/components/SubscriptionEditor";
import SavingsAnalysisPage from "../../features/savings/pages/SavingsAnalysisPage";
import SubscriptionsPage from "../../features/subscriptions/pages/SubscriptionsPage";
import { savingsAnalysis } from "../../features/savings/utils/savingsAnalysis";
vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("../../shared/lib/format", async () => {
  const actual = await vi.importActual("../../shared/lib/format");
  return { ...actual, getTodayDate: () => "2026-10-24" };
});
afterEach(() => {
  cleanup();
  apiRequest.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it("monthly simulation counts yearly and weekly amounts and both video category labels", () => {
  const d = savingsAnalysis([
    {
      id: 1,
      category: "영상",
      amount: 12000,
      cycle: "yearly",
      status: "review",
    },
    {
      id: 2,
      category: "OTT/영상",
      amount: 1200,
      cycle: "weekly",
      status: "active",
    },
    {
      id: 3,
      category: "생활",
      amount: 2000,
      cycle: "monthly",
      status: "active",
    },
  ]);
  expect(d.total).toBe(8200);
  expect(d.saved).toBe(1000);
  expect(d.remaining).toBe(7200);
  expect([...d.duplicateIds]).toEqual([1, 2]);
  expect(d.categories.find((x) => x.category === "영상").amount).toBe(6200);
});
it("service selection sets name and category but saves the user entered price", async () => {
  vi.stubEnv("VITE_API_MODE", "original");
  const onSaved = vi.fn();
  apiRequest.mockImplementation(async (path, options) =>
    options?.method === "POST"
      ? { id: 1, ...options.body }
      : [
          {
            name: "넷플릭스",
            category: "OTT/영상",
            icon: "N",
            background: "#171717",
          },
        ],
  );
  render(<SubscriptionEditor onClose={() => {}} onSaved={onSaved} />);
  await screen.findByRole("option", { name: "넷플릭스" });
  expect(apiRequest.mock.calls.filter(([path]) => path === "/api/v1/catalog")).toHaveLength(1);
  fireEvent.change(screen.getByLabelText("서비스 빠른 선택"), {
    target: { value: "넷플릭스" },
  });
  expect(screen.getByLabelText("항목 이름").value).toBe("넷플릭스");
  expect(screen.getByLabelText("카테고리").value).toBe("OTT/영상");
  fireEvent.change(screen.getByLabelText("결제 금액 (원)"), {
    target: { value: "15900" },
  });
  fireEvent.click(screen.getByRole("button", { name: "저장", exact: true }));
  await waitFor(() =>
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "넷플릭스",
        category: "OTT/영상",
        amount: 15900,
      }),
    ),
  );
});
it("duplicate filter and persisted review action update the savings simulation", async () => {
  let rows = [
    {
      id: 1,
      name: "넷플릭스",
      category: "OTT/영상",
      amount: 15000,
      cycle: "monthly",
      day: 15,
      status: "active",
    },
    {
      id: 2,
      name: "디즈니플러스",
      category: "영상",
      amount: 50000,
      cycle: "monthly",
      day: 15,
      status: "active",
    },
    {
      id: 3,
      name: "Cloud",
      category: "생활",
      amount: 2000,
      cycle: "monthly",
      day: 15,
      status: "active",
    },
  ];
  apiRequest.mockImplementation(async (path, options) => {
    if (path.includes("/catalog") || path === "/cleanup") return [];
    if (options?.method === "PUT") {
      const id = Number(path.split("/").pop());
      rows = rows.map((x) => (x.id === id ? { ...x, ...options.body } : x));
      return rows.find((x) => x.id === id);
    }
    return rows;
  });
  render(<SavingsAnalysisPage />);
  const candidates = within(screen.getByRole("region", { name: "구독 검토 목록" }));
  await candidates.findByText("디즈니플러스");
  fireEvent.click(screen.getByRole("button", { name: "중복 카테고리", exact: true }));
  expect(candidates.queryByText("Cloud")).toBeNull();
  fireEvent.click(
    within(candidates.getByText("디즈니플러스").closest("article")).getByRole("button", {
      name: "절약 검토",
      exact: true,
    }),
  );
  await screen.findByRole("button", { name: "검토 해제" });
  expect(screen.getByRole("img", { name: /검토 항목 제외 시 17,000원/ })).toBeTruthy();
  expect(apiRequest).toHaveBeenCalledWith("/api/v1/subscriptions/2", {
    reviewOnly: true,
    method: "PUT",
    body: expect.objectContaining({ status: "review" }),
  });
});
it("status filter isolates review rows while the database records remain intact", async () => {
  vi.stubEnv("VITE_API_MODE", "original");
  apiRequest.mockImplementation(async (path) =>
    path.includes("/catalog")
      ? []
      : [
          {
            id: 1,
            name: "Active",
            category: "음악",
            amount: 1000,
            cycle: "monthly",
            day: 1,
            status: "active",
          },
          {
            id: 2,
            name: "Review",
            category: "영상",
            amount: 2000,
            cycle: "monthly",
            day: 1,
            status: "review",
          },
        ],
  );
  render(<SubscriptionsPage />);
  await screen.findByText("Active");
  fireEvent.change(screen.getByLabelText("구독 상태 필터"), {
    target: { value: "review" },
  });
  expect(screen.queryByText("Active")).toBeNull();
  expect(screen.getByText("Review")).toBeTruthy();
  expect(apiRequest.mock.calls.every(([, options]) => !options?.method)).toBe(true);
});

it("offers and filters an expanded service catalog without server requests", () => {
  vi.stubEnv("VITE_API_MODE", "server-dev");
  render(<SubscriptionEditor onClose={() => {}} onSaved={() => {}} />);
  const choices = within(screen.getByRole("list", { name: "서비스 목록" }));
  expect(choices.getAllByRole("button")).toHaveLength(6);
  fireEvent.click(screen.getByRole("button", { name: "전체", exact: true }));
  expect(choices.getAllByRole("button").length).toBeGreaterThan(10);
  fireEvent.click(choices.getByRole("button", { name: /스포티파이/ }));
  expect(screen.getByLabelText("항목 이름").value).toBe("스포티파이");
  expect(screen.getByLabelText("카테고리").value).toBe("음악");
  expect(screen.getByLabelText("결제 금액 (원)").value).toBe("");
  fireEvent.change(screen.getByLabelText("서비스 검색"), { target: { value: "노션" } });
  fireEvent.click(choices.getByRole("button", { name: /Notion/ }));
  expect(screen.getByLabelText("카테고리").value).toBe("생산성");
  expect(choices.getAllByRole("button")).toHaveLength(1);
  expect(apiRequest).not.toHaveBeenCalled();
});

it("stores cleanup plans in the same browser when Spring lacks the cleanup endpoint", async () => {
  const memberId = "01900000-0000-7000-8000-000000000001";
  const subscription = {
    id: "01900000-0000-7000-8000-000000000002",
    name: "넷플릭스",
    monthlyAmount: 17000,
  };
  storeMemberSession(memberId, false);
  apiRequest.mockRejectedValue(
    Object.assign(new Error("기능 사용 불가"), { code: "API_NOT_AVAILABLE" }),
  );
  try {
    const view = render(<SubscriptionCleanupList subscriptions={[subscription]} />);
    await screen.findByText("정리 계획은 이 계정의 현재 브라우저에 저장됩니다.");
    fireEvent.change(screen.getByLabelText("정리할 구독"), { target: { value: subscription.id } });
    fireEvent.click(screen.getByRole("button", { name: "정리 계획 저장" }));
    await screen.findByText("넷플릭스 · 해지 예정");
    view.unmount();
    render(<SubscriptionCleanupList subscriptions={[subscription]} />);
    await screen.findByText("넷플릭스 · 해지 예정");
    fireEvent.click(screen.getByRole("button", { name: "목록에서 빼기" }));
    await screen.findByText("저장된 정리 계획이 없습니다.");
    expect(apiRequest.mock.calls).toEqual([["/cleanup"], ["/cleanup"]]);
  } finally {
    clearMemberSession();
    localStorage.removeItem(`routineslim.subscription-plans.cleanup.${memberId}`);
  }
});

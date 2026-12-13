import BudgetPage from "../../features/savings/pages/BudgetPage";
import CommunityPage from "../../features/community/pages/CommunityPage";
import React from "react";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import FreeTrialsPage from "../../features/subscriptions/pages/FreeTrialsPage";
import MonthlyReportPage from "../../features/reports/pages/MonthlyReportPage";
import SubscriptionComparisonPage from "../../features/subscriptions/pages/SubscriptionComparisonPage";
import SavingsGoalPage from "../../features/savings/pages/SavingsGoalPage";
import SupportCenterPage from "../../features/support/pages/SupportCenterPage";
import CommunityActivityPage from "../../features/community/pages/CommunityActivityPage";
import NotificationCenterPage from "../../features/notifications/pages/NotificationCenterPage";
import SubscriptionDetailPage from "../../features/subscriptions/pages/SubscriptionDetailPage";
import App from "../../app/App";
import AdminPage from "../../features/admin/pages/AdminPage";
import BrandLogo from "../../shared/components/BrandLogo";
import { apiRequest } from "../../shared/api/apiClient";
vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("../../shared/lib/format", async () => {
  const actual = await vi.importActual("../../shared/lib/format");
  return { ...actual, getTodayDate: () => "2026-10-24" };
});
afterEach(() => {
  vi.unstubAllEnvs();
  cleanup();
  vi.restoreAllMocks();
  apiRequest.mockReset();
});
it("saves a free trial through the API and displays the saved record", async () => {
  let items = [];
  apiRequest.mockImplementation(async (path, options) => {
    if (options?.method === "POST") {
      items = [{ id: "trial-1", ...options.body }];
      return items[0];
    }
    return items;
  });
  render(<FreeTrialsPage />);
  await screen.findByText("무료체험을 등록하면 종료 일정이 표시됩니다.");
  fireEvent.click(screen.getByRole("button", { name: "＋ 무료체험 등록" }));
  fireEvent.change(screen.getByLabelText("서비스 이름"), {
    target: { value: "My trial" },
  });
  fireEvent.change(screen.getByLabelText("전환 후 결제 금액 (원)"), {
    target: { value: "4900" },
  });
  fireEvent.click(screen.getByRole("button", { name: "저장", exact: true }));
  await screen.findByText("My trial");
  expect(apiRequest).toHaveBeenCalledWith("/api/v1/trials", {
    method: "POST",
    body: {
      name: "My trial",
      category: "영상",
      endDate: "2026-10-24",
      amount: 4900,
      notifyDays: 3,
      status: "ACTIVE",
    },
  });
});
it("monthly settlement uses server totals and does not invent missing comparisons", async () => {
  apiRequest.mockResolvedValue({
    month: "2026-10",
    total: 0,
    previousTotal: 0,
    hasPrevious: false,
    difference: null,
    paymentCount: 0,
    categories: [],
    history: [{ month: "2026-10", amount: 0 }],
  });
  render(<MonthlyReportPage navigate={() => {}} />);
  await screen.findByText("이전 달의 기록이 없어 지출을 비교할 수 없습니다.");
  expect(screen.getByText("선택한 달의 결제 기록이 없습니다.")).toBeTruthy();
});
it("persists selected real catalog plan IDs", async () => {
  const plan = {
    id: "plan-1",
    service: "Video",
    plan: "Basic",
    category: "영상",
    amount: 9900,
    cycle: "monthly",
    features: ["HD"],
    sourceUrl: "https://example.com",
    updatedAt: "2026-10-24T00:00:00Z",
  };
  apiRequest.mockImplementation(async (path, options) =>
    options?.method === "PUT" ? null : path.endsWith("/selection") ? [] : [plan],
  );
  render(<SubscriptionComparisonPage />);
  await screen.findByText("Basic");
  fireEvent.click(screen.getByRole("button", { name: "비교에 추가" }));
  fireEvent.click(screen.getByRole("button", { name: "선택 저장" }));
  await screen.findByText("비교 선택을 이 브라우저에 저장했습니다.");
  expect(apiRequest).toHaveBeenCalledWith("/api/v1/comparison/selection", {
    method: "PUT",
    body: { ids: ["plan-1"] },
  });
});
it("goal checklist changes are saved on the server", async () => {
  let goal = {
    id: "goal-1",
    title: "Save",
    month: "2026-10",
    target: 10000,
    tasks: ["Check subscription"],
    completed: [false],
  };
  apiRequest.mockImplementation(async (path, options) => {
    if (options?.method === "PUT") {
      goal = { ...goal, ...options.body };
      return goal;
    }
    return { goal, entries: [], saved: 0, percent: 0 };
  });
  render(<SavingsGoalPage navigate={() => {}} />);
  await screen.findByLabelText("Check subscription");
  fireEvent.click(screen.getByLabelText("Check subscription"));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/api/v1/goals/goal-1", {
      method: "PUT",
      body: { ...goal, completed: [true] },
    }),
  );
});
it("customer inquiries are submitted and appear under my inquiries", async () => {
  vi.stubEnv("VITE_API_MODE", "original");
  let items = [];
  apiRequest.mockImplementation(async (path, options) => {
    if (options?.method === "POST") {
      items = [{ id: "q1", ...options.body, status: "OPEN", createdAt: "2026-10-24" }];
      return items[0];
    }
    return path.endsWith("/inquiries") ? items : [];
  });
  render(<SupportCenterPage user="member" navigate={() => {}} />);
  await screen.findByText("공개된 FAQ가 없습니다.");
  fireEvent.click(screen.getByRole("button", { name: "문의하기" }));
  fireEvent.change(screen.getByLabelText("제목"), {
    target: { value: "My question" },
  });
  fireEvent.change(screen.getByLabelText("문의 내용"), {
    target: { value: "Please help" },
  });
  fireEvent.click(screen.getByRole("button", { name: "문의 등록" }));
  await screen.findByText("My question");
  expect(screen.getByText("답변 대기")).toBeTruthy();
});
it("the Spring support center sends AI questions and displays stored answers", async () => {
  const question = "구독은 어디에서 추가하나요?";
  const answer = "구독 목록에서 추가할 수 있습니다.";
  let content = [];
  apiRequest.mockImplementation(async (path, options) => {
    if (path === "/inquiry/chat") {
      content = [
        { chatId: 1, question: options.body.messages[0].content, answer, createdAt: "2026-10-24" },
      ];
      return { choices: [{ message: { content: answer } }] };
    }
    if (path === "/inquiry/history?page=0") return { content, totalPages: 1 };
    return [];
  });
  render(<SupportCenterPage user="member" navigate={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "AI 문의" }));
  await screen.findByText("아직 문의 기록이 없습니다.");
  fireEvent.change(screen.getByLabelText("루틴슬림 사용법에 관한 질문"), {
    target: { value: question },
  });
  fireEvent.click(screen.getByRole("button", { name: "질문 보내기" }));
  await screen.findByText(answer);
  expect(apiRequest).toHaveBeenCalledWith("/inquiry/chat", {
    method: "POST",
    body: { messages: [{ role: "user", content: question }] },
  });
  await waitFor(() => expect(screen.getAllByText(answer)).toHaveLength(1));
});
it("my activity opens the correct community post", async () => {
  vi.stubEnv("VITE_API_MODE", "original");
  const navigate = vi.fn();
  apiRequest.mockResolvedValue({
    posts: [{ id: 42, title: "My post", category: "자유", createdAt: "2026-10-24" }],
    comments: [],
    likes: [],
  });
  render(<CommunityActivityPage navigate={navigate} />);
  await screen.findByText("My post");
  fireEvent.click(screen.getByRole("button", { name: "글 보기" }));
  expect(navigate).toHaveBeenCalledWith("community", 42);
});
it("notifications support read all through the real endpoint", async () => {
  let rows = [
    {
      id: "n1",
      title: "Upcoming",
      content: "Tomorrow",
      read: false,
      createdAt: "2026-10-24",
      page: "trials",
    },
  ];
  apiRequest.mockImplementation(async (path, options) => {
    if (options?.method === "POST") rows = rows.map((x) => ({ ...x, read: true }));
    return rows;
  });
  render(<NotificationCenterPage navigate={() => {}} />);
  await screen.findByText("Upcoming");
  fireEvent.click(screen.getByRole("button", { name: "모두 읽음" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/api/v1/notifications/read-all", {
      method: "POST",
    }),
  );
  await screen.findByRole("button", { name: "읽지 않음 0" });
  expect(apiRequest.mock.calls.filter(([path]) => path === "/api/v1/notifications")).toHaveLength(
    1,
  );
});
it("keeps a notification visible when marking it read fails", async () => {
  apiRequest.mockImplementation(async (_, options) => {
    if (options?.method === "POST") throw new Error("알림 확인 실패");
    return [{ id: "n1", title: "Upcoming", content: "Tomorrow", read: false, page: "trials" }];
  });
  const navigate = vi.fn();
  render(<NotificationCenterPage navigate={navigate} />);
  await screen.findByText("Upcoming");
  fireEvent.click(screen.getByRole("button", { name: "확인", exact: true }));
  expect((await screen.findByRole("alert")).textContent).toBe("알림 확인 실패");
  expect(navigate).not.toHaveBeenCalled();
});
it("subscription management notes are saved", async () => {
  apiRequest.mockImplementation(async (path, options) =>
    options?.method === "PUT"
      ? null
      : {
          subscription: {
            id: 1,
            name: "Music",
            amount: 1000,
            category: "음악",
            cycle: "monthly",
            day: 1,
            status: "active",
          },
          payments: [],
          changes: [],
          note: "",
          totalPaid: 0,
        },
  );
  render(<SubscriptionDetailPage id={1} navigate={() => {}} />);
  await screen.findByLabelText("구독 관리 메모");
  fireEvent.change(screen.getByLabelText("구독 관리 메모"), {
    target: { value: "Review later" },
  });
  fireEvent.click(screen.getByRole("button", { name: "메모 저장" }));
  await screen.findByText("메모를 저장했습니다.");
  expect(apiRequest).toHaveBeenCalledWith("/api/v1/subscriptions/1/note", {
    method: "PUT",
    body: { note: "Review later" },
  });
});
it("old account recovery links return guests to ordinary login", async () => {
  window.history.replaceState({}, "", "/#recovery");
  apiRequest.mockRejectedValue(new Error("Unauthorized"));
  render(<App />);
  await screen.findByRole("heading", { name: "로그인", exact: true });
  expect(screen.queryByLabelText("가입 시 인증한 이메일")).toBeNull();
  expect(apiRequest.mock.calls.some(([path]) => path.startsWith("/api/recovery/"))).toBe(false);
  window.history.replaceState({}, "", "/");
});
it("admin can create published content through the admin API", async () => {
  apiRequest.mockImplementation(async (path) =>
    path.endsWith("/overview")
      ? { members: 1, posts: 0, reports: 0, openInquiries: 0 }
      : path.includes("/members")
        ? { content: [], total: 0 }
        : [],
  );
  render(<AdminPage user="admin" />);
  await screen.findByText("공지사항 관리");
  expect(screen.queryByRole("button", { name: "회원 관리" })).toBeNull();
  expect(apiRequest).not.toHaveBeenCalledWith("/api/v1/admin/overview");
  fireEvent.click(screen.getByRole("button", { name: "＋ 등록" }));
  fireEvent.change(screen.getByLabelText("제목"), {
    target: { value: "Notice" },
  });
  fireEvent.change(screen.getByLabelText("내용"), {
    target: { value: "New announcement" },
  });
  fireEvent.click(screen.getByRole("button", { name: "저장", exact: true }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/api/v1/admin/content/notice", {
      method: "POST",
      body: {
        title: "Notice",
        category: "이용 안내",
        content: "New announcement",
        published: true,
      },
    }),
  );
});
it("the shared logo is consistent across authentication and the app", () => {
  render(<BrandLogo />);
  expect(screen.getByText("R")).toBeTruthy();
  expect(screen.getByText("루틴슬림")).toBeTruthy();
  expect(screen.queryByText("◉")).toBeNull();
});
it("cannot overwrite a saved comparison before its selection has loaded", async () => {
  let finish;
  const plan = {
    id: "plan-1",
    service: "Video",
    plan: "Basic",
    category: "영상",
    amount: 9900,
    cycle: "monthly",
    features: [],
    updatedAt: "2026-10-24",
  };
  apiRequest.mockImplementation((path) =>
    path.endsWith("/selection")
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : Promise.resolve([plan]),
  );
  render(<SubscriptionComparisonPage />);
  await screen.findByText("Basic");
  expect(screen.getByRole("button", { name: "선택 저장" }).disabled).toBe(true);
  expect(screen.getByRole("button", { name: "비교에 추가" }).disabled).toBe(true);
  finish([plan]);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "선택 저장" }).disabled).toBe(false),
  );
  expect(screen.getByRole("button", { name: "선택 해제" })).toBeTruthy();
});

it("keeps budget estimates visible when actual payments are unavailable", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path === "/api/v1/expenses/summary") return { monthlyTotal: 5100 };
    if (path.startsWith("/api/v1/payments/summary") || path.startsWith("/api/v1/calendar/events"))
      throw Object.assign(new Error("실제 결제 내역 조회 불가"), { code: "API_NOT_AVAILABLE" });
    return { json: '"10000"' };
  });
  render(<BudgetPage user="sample" />);
  await screen.findByText("5,100원");
  await screen.findByText("실제 결제 내역 조회 불가");
  expect(screen.queryByText("0원")).toBeNull();
});

it("shows a labelled subscription estimate when monthly billing is unavailable", async () => {
  apiRequest.mockImplementation(async (path) => {
    if (path.startsWith("/api/v1/reports/monthly"))
      throw Object.assign(new Error("실제 결제 내역 조회 불가"), { code: "API_NOT_AVAILABLE" });
    if (path === "/api/v1/calendar/events?year=2026&month=10&estimate=1") return [{ amount: 5800 }];
    throw new Error(path);
  });
  render(<MonthlyReportPage />);
  await screen.findByRole("heading", { name: "선택한 달 예상 구독료" });
  await screen.findByText("5,800원");
  expect(screen.getByRole("button", { name: "CSV 내보내기" }).disabled).toBe(true);
});

it("shows an unavailable community without false zero counts or enabled posting", async () => {
  apiRequest.mockRejectedValue(
    Object.assign(new Error("커뮤니티 기능 사용 불가"), { code: "API_NOT_AVAILABLE" }),
  );
  const view = render(<CommunityPage />);
  await screen.findByText("커뮤니티 기능 사용 불가");
  expect(screen.getByRole("button", { name: /글쓰기/ }).disabled).toBe(true);
  expect(screen.queryByText("아직 게시글이 없습니다.")).toBeNull();
  view.unmount();
  render(<CommunityActivityPage />);
  await screen.findByText("커뮤니티 기능 사용 불가");
  expect(screen.queryByText("0개")).toBeNull();
});

it("registers the current goal automatically and shows estimated cancellation savings once", async () => {
  vi.stubEnv("VITE_API_MODE", "server-dev");
  let goal = null;
  apiRequest.mockImplementation(async (path, options) => {
    if (path === "/api/v1/subscriptions") return [{ status: "active", monthlyAmount: 50000 }];
    if (path === "/api/v1/reports/savings?month=2026-10") return { monthSavedAmount: 2500 };
    if (path === "/api/v1/goals" && options.method === "POST") {
      goal = { id: "auto", ...options.body };
      return goal;
    }
    return { goal, entries: [], saved: 1000 };
  });
  render(<SavingsGoalPage navigate={vi.fn()} />);
  await screen.findByText("50%");
  expect(screen.getByText("이번 달 목표를 자동으로 등록했습니다.")).toBeTruthy();
  expect(apiRequest).toHaveBeenCalledWith("/api/v1/goals", {
    method: "POST",
    body: expect.objectContaining({ month: "2026-10", target: 5000, automatic: true }),
  });
  expect(
    apiRequest.mock.calls.filter(
      ([path, options]) => path === "/api/v1/goals" && options?.method === "POST",
    ),
  ).toHaveLength(1);
});

it("edits checklist items in place and preserves completed state through renames", async () => {
  let goal = {
    id: "goal-1",
    title: "자동 목표",
    month: "2026-10",
    target: 10000,
    tasks: ["다 본 구독", "삭제할 항목"],
    completed: [true, false],
  };
  apiRequest.mockImplementation(async (path, options) => {
    if (path === "/api/v1/goals/goal-1" && options?.method === "PUT") {
      goal = { ...goal, ...options.body };
      return goal;
    }
    return { goal, entries: [], saved: 0 };
  });
  render(<SavingsGoalPage navigate={vi.fn()} />);
  await screen.findByText("다 본 구독");
  fireEvent.click(screen.getByRole("button", { name: "실천 목표 수정" }));
  fireEvent.change(screen.getByLabelText("실천 항목 1", { exact: true }), {
    target: { value: "다 본 구독 검토" },
  });
  fireEvent.click(screen.getByRole("button", { name: "실천 항목 2 삭제" }));
  fireEvent.click(screen.getByRole("button", { name: "＋ 항목 추가" }));
  fireEvent.change(screen.getByLabelText("실천 항목 2", { exact: true }), {
    target: { value: "새로운 실천" },
  });
  fireEvent.click(screen.getByRole("button", { name: "실천 항목 저장" }));
  expect((await screen.findByRole("checkbox", { name: "다 본 구독 검토" })).checked).toBe(true);
  expect(screen.getByRole("checkbox", { name: "새로운 실천" }).checked).toBe(false);
  expect(screen.queryByRole("checkbox", { name: "삭제할 항목" })).toBeNull();
  expect(goal.target).toBe(10000);
});

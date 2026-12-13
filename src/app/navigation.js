export const navigation = [
  { key: "dashboard", label: "대시보드", icon: "grid" },
  { key: "subscriptions", label: "구독 · 고정비", icon: "wallet" },
  { key: "savings", label: "맞춤 절약 분석", icon: "spark" },
  { key: "payments", label: "결제 내역", icon: "chart" },
  { key: "calendar", label: "캘린더", icon: "calendar" },
  { key: "community", label: "커뮤니티", icon: "message" },
  { key: "receipt-scan", label: "영수증 OCR", icon: "wallet" },
  { key: "insights", label: "지출 차트", icon: "bars" },
  { key: "budget", label: "월 예산", icon: "coins" },
  { key: "reminder-settings", label: "결제 알림 설정", icon: "settings" },
  { key: "profile", label: "마이페이지", icon: "user" },
  { key: "trials", label: "무료체험 관리", icon: "clock" },
  { key: "monthly", label: "월간 결산", icon: "chart" },
  { key: "cancellation-report", label: "해지 절약 리포트", icon: "chart" },
  { key: "comparison", label: "구독 비교", icon: "compare" },
  { key: "goals", label: "절약 목표 · 챌린지", icon: "target" },
  { key: "activity", label: "내 활동", icon: "message" },
  { key: "notifications", label: "알림센터", icon: "bell" },
  { key: "support", label: "고객센터", icon: "help" },
  { key: "about", label: "서비스 소개", icon: "info" },
  { key: "admin", label: "관리자 대시보드", icon: "shield" },
];

const items = new Map(navigation.map((item) => [item.key, item]));

export const workspaceGroups = [
  ["구독과 결제", ["dashboard", "subscriptions", "calendar", "payments", "trials", "receipt-scan"]],
  [
    "지출과 절약",
    ["insights", "monthly", "budget", "savings", "cancellation-report", "comparison", "goals"],
  ],
  ["커뮤니티", ["community", "activity"]],
  ["계정과 도움말", ["notifications", "reminder-settings", "profile", "support", "about", "admin"]],
].map(([label, keys]) => ({ label, items: keys.map((key) => items.get(key)) }));

const searchTerms = {
  subscriptions: "고정비 등록 추가 서비스",
  calendar: "결제 공휴일 달력 일정",
  payments: "청구 기록 결제 내역 지출 리포트",
  "receipt-scan": "영수증 스캔 인식 OCR",
  insights: "카테고리별 지출 차트 비용",
  savings: "절약 분석 지출 줄이기 정리",
  comparison: "구독 요금 월 비용 비교",
  profile: "회원정보 이메일 비밀번호 변경 내 정보 백업",
  support: "FAQ 공지사항 AI 문의 도움말 질문",
};

export function searchWorkspace(groups, query) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return groups
    .map(({ label, items }) => ({
      label,
      items: items.filter(({ key, label: title }) => {
        const value = `${title} ${label} ${searchTerms[key] ?? ""}`.toLowerCase();
        return terms.every((term) => value.includes(term));
      }),
    }))
    .filter(({ items }) => items.length);
}

export const routeKeys = new Set([
  ...navigation.map((item) => item.key),
  "subscription-detail",
  "login",
]);

export function currentRoute() {
  try {
    const hash = window.location.hash.slice(1);
    const [key, id] = (hash || window.location.pathname.slice(1)).split("/");
    return { key: routeKeys.has(key) ? key : "dashboard", id: id ? decodeURIComponent(id) : null };
  } catch {
    return { key: "dashboard", id: null };
  }
}

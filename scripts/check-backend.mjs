import { loadEnv } from "vite";
import { resolveBackendUrl } from "../config/backend.js";

const env = loadEnv("development", process.cwd(), "");
const direct = Boolean(env.VITE_API_BASE_URL?.trim());
const settingsKey = direct ? "VITE_API_BASE_URL" : "API_PROXY_TARGET";
const target = resolveBackendUrl(env, settingsKey);
const base = target.href.replace(/\/+$/, "");
const month = new Date().toISOString().slice(0, 7);

const routes = [
  ["회원", "/users/me"],
  ["구독", "/api/v1/subscriptions"],
  ["커뮤니티", "/api/v1/community/posts?page=0&size=1"],
  ["결제", `/payment/monthly?yearMonth=${month}`],
  ["사용량", "/usage"],
  ["정리 목록", "/cleanup"],
  ["공지사항", "/api/v1/support/notices"],
  ["FAQ", "/api/v1/support/faqs"],
  ["관리자 권한", "/api/v1/community/moderation"],
  ["AI 문의 기록", "/inquiry/history?page=0"],
];

console.log(`서버 점검 주소 (${settingsKey}) ${base}`);
const checks = await Promise.all(
  routes.map(async ([feature, path]) => {
    try {
      const response = await fetch(base + path, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(4000),
        redirect: "manual",
      });
      const type = response.headers.get("content-type") || "";
      const body = type.includes("json") ? await response.json() : null;
      if (
        (response.ok && type.includes("json")) ||
        (response.status === 400 && JSON.stringify(body)?.includes("X-Member-Id"))
      )
        return { feature, path, status: "경로 확인" };
      return {
        feature,
        path,
        status: response.status === 404 ? "경로 없음 (404)" : `확인 실패 (HTTP ${response.status})`,
        failed: true,
      };
    } catch {
      return { feature, path, status: "연결할 수 없음", failed: true };
    }
  }),
);

for (const { feature, path, status } of checks) console.log(`${feature}  ${status}  ${path}`);
if (checks.some(({ failed }) => failed)) {
  console.error("연결 주소와 실행 중인 Spring 프로젝트를 확인해주세요.");
  process.exitCode = 1;
}

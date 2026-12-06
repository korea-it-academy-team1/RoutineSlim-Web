import { afterEach, expect, test, vi } from "vitest";
import { subscriptionCategory } from "../../shared/api/server/subscriptionCategories";
import { categoryColor } from "../../shared/lib/spendingCategories";

afterEach(() => vi.unstubAllEnvs());

test("recognizes categories in service names and keeps known category colors distinct", () => {
  const services = [
    ["[더미] 운동 서비스", "운동"],
    ["[더미] 학습 서비스", "학습"],
    ["[더미] 디자인 도구", "디자인"],
    ["[더미] 음악 서비스 A", "음악"],
    ["[더미] 영상 서비스 C", "영상"],
    ["[더미] 클라우드 저장소", "클라우드"],
    ["쿠팡 와우", "쇼핑"],
    ["알 수 없는 서비스", "미분류"],
  ];
  for (const [name, category] of services) {
    expect(subscriptionCategory(42, name)).toBe(category);
  }
  expect(subscriptionCategory(4, "[더미] 운동 서비스")).toBe("운동");
  expect(new Set(services.map(([, category]) => categoryColor(category))).size).toBe(
    services.length,
  );
  expect(categoryColor("OTT/영상")).toBe(categoryColor("영상"));
});

test("honors a configured category with a custom name", () => {
  vi.stubEnv("VITE_SERVER_CATEGORY_IDS", '{"플랫폼":10}');
  expect(subscriptionCategory(10, "넷플릭스")).toBe("플랫폼");
});

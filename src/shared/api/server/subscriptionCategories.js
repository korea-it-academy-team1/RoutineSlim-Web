import { categoryLabel, classifySpendingCategory } from "../../lib/spendingCategories";

// Database IDs come from the server seed or from the configured mapping.
const defaults = { 영상: 1, 음악: 2, 클라우드: 3, 쇼핑: 4 };

export function getCategoryIds() {
  let overrides;
  try {
    overrides = JSON.parse(import.meta.env.VITE_SERVER_CATEGORY_IDS || "{}");
  } catch {
    throw new Error("VITE_SERVER_CATEGORY_IDS의 JSON 형식을 확인해주세요.");
  }
  if (
    !overrides ||
    Array.isArray(overrides) ||
    typeof overrides !== "object" ||
    Object.entries(overrides).some(
      ([name, id]) => !name.trim() || !Number.isSafeInteger(id) || id < 1,
    )
  )
    throw new Error("카테고리 설정은 이름과 양의 정수 ID를 가진 JSON 객체여야 합니다.");
  // A nonempty override replaces defaults to avoid misleading duplicate ID names.
  return Object.keys(overrides).length ? overrides : { ...defaults };
}
export function categoryName(id) {
  const match = Object.entries(getCategoryIds()).find(([, value]) => value === Number(id));
  return categoryLabel(match?.[0]);
}

export function categoryId(name) {
  const ids = getCategoryIds();
  if (Object.hasOwn(ids, name)) return ids[name];
  const label = categoryLabel(name);
  const match = Object.entries(ids).find(([key]) => categoryLabel(key) === label);
  if (match && label !== "미분류") return match[1];
  const legacy = /^카테고리 ([1-9][0-9]*)$/.exec(name || "");
  return legacy ? Number(legacy[1]) : undefined;
}

export function subscriptionCategory(id, serviceName) {
  return classifySpendingCategory(categoryName(id), serviceName);
}

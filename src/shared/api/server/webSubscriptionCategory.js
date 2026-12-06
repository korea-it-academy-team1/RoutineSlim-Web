import { categoryId } from "./subscriptionCategories";

export const extraSubscriptionCategories = [
  "멤버십",
  "생산성",
  "디자인",
  "학습",
  "운동",
  "게임",
  "통신",
  "생활",
  "기타",
];

const storageKey = (id) => `routineslim.web-subscription-category.${id}`;

export function readWebCategory(id) {
  try {
    return localStorage.getItem(storageKey(id));
  } catch {
    return null;
  }
}

export function saveWebCategory(id, category) {
  if (extraSubscriptionCategories.includes(category) && !categoryId(category)) {
    localStorage.setItem(storageKey(id), category);
  } else if (readWebCategory(id)) {
    localStorage.removeItem(storageKey(id));
  }
}

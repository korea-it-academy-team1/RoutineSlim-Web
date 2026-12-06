import { classifySpendingCategory } from "../../../shared/lib/spendingCategories";
import { isActiveSubscriptionStatus } from "../../../shared/lib/subscriptionRules";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";
export function savingsAnalysis(subscriptions) {
  subscriptions = subscriptions.filter((s) => isActiveSubscriptionStatus(s.status));
  const key = (s) => classifySpendingCategory(s.category, s.name);
  const categories = new Map();
  for (const s of subscriptions) categories.set(key(s), (categories.get(key(s)) || 0) + 1);
  const total = subscriptions.reduce((sum, s) => sum + monthlyAmount(s), 0),
    review = subscriptions.filter((s) => s.status === "review"),
    saved = review.reduce((sum, s) => sum + monthlyAmount(s), 0);
  return {
    total,
    saved,
    remaining: Math.max(0, total - saved),
    reviewCount: review.length,
    duplicateIds: new Set(
      subscriptions.filter((s) => (categories.get(key(s)) || 0) > 1).map((s) => s.id),
    ),
    categories: [...categories.keys()].map((category) => ({
      category,
      amount: subscriptions
        .filter((s) => key(s) === category)
        .reduce((sum, s) => sum + monthlyAmount(s), 0),
    })),
  };
}

import { isActiveSubscriptionStatus, isBillableStatus } from "../../lib/subscriptionRules";
import { getSubscriptions } from "./subscriptionQueries";
import { monthlyAmount } from "../../lib/monthlyAmount";
export async function getExpenseSummary() {
  const subscriptions = await getSubscriptions();
  const rows = subscriptions.filter((s) => isActiveSubscriptionStatus(s.status));
  const byCategory = new Map();
  for (const row of rows) {
    const category = row.category;
    byCategory.set(category, (byCategory.get(category) || 0) + monthlyAmount(row));
  }
  const monthlyTotal = rows.reduce((sum, row) => sum + monthlyAmount(row), 0);
  return {
    monthlyTotal,
    annualTotal: monthlyTotal * 12,
    subscriptionCount: subscriptions.filter((s) => isBillableStatus(s.status)).length,
    byCategory: Object.fromEntries(byCategory),
  };
}

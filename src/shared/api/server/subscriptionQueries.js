import { readSubscriptionPlans, saveSubscriptionPlan } from "../../storage/subscriptionPlanStorage";
import { requireMemberId } from "./memberSession";
import { client, request } from "./serverConnection";
import { mapSubscriptionResponse } from "./subscriptionMapping";
export async function getSubscriptionsWithUsage() {
  // Usage is supplementary: a failed usage request must not hide valid subscriptions.
  const [subscriptions, usage] = await Promise.allSettled([
    client.listSubscriptions(),
    request("/usage"),
  ]);
  if (subscriptions.status === "rejected") throw subscriptions.reason;
  const local = usage.status === "rejected" && usage.reason?.code === "API_NOT_AVAILABLE";
  const checks =
    usage.status === "fulfilled"
      ? usage.value
      : local
        ? readSubscriptionPlans(requireMemberId(), "review")
        : [];
  const checksBySubscription = new Map(checks.map((check) => [check.subscriptionId, check]));
  return subscriptions.value.map((row) => ({
    ...mapSubscriptionResponse(row, checksBySubscription.get(row.id)),
    usageAvailable: usage.status === "fulfilled",
    ...(local && { reviewStoredLocally: true }),
  }));
}

export async function getSubscriptions() {
  return (await client.listSubscriptions()).map((row) => mapSubscriptionResponse(row));
}

export async function setSubscriptionReview(row, review) {
  const usageLevel = review ? "RARELY" : "OFTEN";
  try {
    const usage = await request(`/usage/${row.id}`, { method: "PUT", body: { usageLevel } });
    return mapSubscriptionResponse(row, usage);
  } catch (error) {
    if (error.code !== "API_NOT_AVAILABLE") throw error;
    saveSubscriptionPlan(requireMemberId(), "review", row.id, review ? { usageLevel } : null);
    return {
      ...mapSubscriptionResponse(row, { usageLevel }),
      usageAvailable: false,
      reviewStoredLocally: true,
    };
  }
}

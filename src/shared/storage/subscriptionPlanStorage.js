function storageKey(memberId, kind) {
  return `routineslim.subscription-plans.${kind}.${memberId}`;
}

export function readSubscriptionPlans(memberId, kind) {
  try {
    const rows = JSON.parse(localStorage.getItem(storageKey(memberId, kind)) ?? "[]");
    if (!Array.isArray(rows)) throw new Error();
    return rows;
  } catch {
    throw new Error("이 브라우저에 저장된 계획을 불러올 수 없습니다.");
  }
}

export function saveSubscriptionPlan(memberId, kind, subscriptionId, plan) {
  const rows = readSubscriptionPlans(memberId, kind).filter(
    (row) => row.subscriptionId !== subscriptionId,
  );
  if (plan) rows.push({ ...plan, subscriptionId });
  try {
    localStorage.setItem(storageKey(memberId, kind), JSON.stringify(rows));
  } catch {
    throw new Error("이 브라우저에 계획을 저장할 수 없습니다.");
  }
  return rows;
}

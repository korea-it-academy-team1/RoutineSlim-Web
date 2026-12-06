export const billingCycleUnits = { weekly: "주", monthly: "개월", yearly: "년" };
const singleCycleLabels = { weekly: "매주", monthly: "매월", yearly: "매년" };

export function billingCycleLabel(cycle, interval = 1) {
  return interval > 1 && billingCycleUnits[cycle]
    ? `${interval}${billingCycleUnits[cycle]}마다`
    : singleCycleLabels[cycle] || "매월";
}

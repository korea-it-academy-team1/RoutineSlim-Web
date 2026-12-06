import { request } from "./serverConnection";
import { subscriptionCategory } from "./subscriptionCategories";
import { appScheduledEvents, shiftMonth } from "../../lib/billingCalendar";
import { getTodayDate } from "../../lib/format";
import { getSubscriptions } from "./subscriptionQueries";
export function mapPaymentResponse(row) {
  return {
    ...row,
    id: `${row.subscriptionId}:${row.billedOn}`,
    description: row.subscriptionName,
    paidOn: row.billedOn,
    category: subscriptionCategory(row.categoryId, row.subscriptionName),
  };
}
export async function getMonthlyPayments(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || ""))
    throw new Error("조회 월을 YYYY-MM 형식으로 선택해주세요.");
  return request(`/payment/monthly?yearMonth=${encodeURIComponent(month)}`);
}

export async function getCalendarEvents(month) {
  const current = getTodayDate().slice(0, 7);
  const [payments, subscriptions] = await Promise.all([
    month <= current ? getMonthlyPayments(month).then((result) => result.payments) : [],
    month >= current ? getSubscriptions() : [],
  ]);
  const records = payments.map((row) => ({
    subscriptionId: row.subscriptionId,
    name: row.subscriptionName,
    amount: row.amount,
    category: subscriptionCategory(row.categoryId, row.subscriptionName),
    categoryId: row.categoryId,
    date: row.billedOn,
    projected: false,
  }));
  const billed = new Set(records.map((event) => `${event.subscriptionId}:${event.date}`));
  const pending = appScheduledEvents(subscriptions, month).filter(
    (event) => !billed.has(`${event.subscriptionId}:${event.date}`),
  );
  return [...records, ...pending].sort((a, b) => a.date.localeCompare(b.date));
}
export async function getMonthlyReport(month) {
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
  const values = await Promise.all(months.map(getMonthlyPayments));
  const current = values[5],
    previous = values[4];
  const categories = new Map();
  for (const row of current.payments) {
    const name = subscriptionCategory(row.categoryId, row.subscriptionName);
    categories.set(name, (categories.get(name) || 0) + row.amount);
  }
  return {
    total: current.totalAmount,
    paymentCount: current.count,
    previousTotal: previous.totalAmount,
    hasPrevious: previous.count > 0,
    difference: current.totalAmount - previous.totalAmount,
    history: values.map((x, i) => ({ month: months[i], amount: x.totalAmount })),
    categories: [...categories].map(([category, amount]) => ({ category, amount })),
  };
}

import { subscriptionCategory } from "./subscriptionCategories";
import { monthlyAmount } from "../../lib/monthlyAmount";
import { dateText, getTodayDate } from "../../lib/format";
import { getSubscriptions } from "./subscriptionQueries";
import { request } from "./serverConnection";

function monthIndex(month) {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
}

export async function getCancellationReport(month = getTodayDate().slice(0, 7)) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > getTodayDate().slice(0, 7))
    throw new Error("이번 달 또는 이전 달을 선택해주세요.");

  try {
    const report = await request(`/api/v1/reports/savings?month=${month}`);
    return {
      ...report,
      canceledSubscriptions: (report.canceledSubscriptions ?? []).map((row) => ({
        ...row,
        category: subscriptionCategory(row.categoryId, row.name),
      })),
    };
  } catch (error) {
    if (error.status !== 404) throw error;
  }

  const canceled = (await getSubscriptions())
    .filter((row) => {
      const date = dateText(row.canceledAt);
      return (
        row.status === "canceled" &&
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        (!row.trialEndDate || date > row.trialEndDate)
      );
    })
    .sort((a, b) => b.canceledAt.localeCompare(a.canceledAt));
  const relevant = canceled
    .filter((row) => row.canceledAt.slice(0, 7) <= month)
    .map((row) => ({
      subscriptionId: row.id,
      name: row.name,
      categoryId: row.categoryId,
      category: row.category,
      canceledAt: row.canceledAt,
      monthlyAmount: monthlyAmount(row),
      savedSoFar: monthlyAmount(row) * (monthIndex(month) - monthIndex(row.canceledAt) + 1),
    }));
  const canceledSubscriptions = relevant.filter((row) => row.canceledAt.startsWith(month));
  return {
    month,
    firstMonth: canceled.at(-1)?.canceledAt.slice(0, 7) ?? null,
    latestCanceledMonth: canceled[0]?.canceledAt.slice(0, 7) ?? null,
    monthSavedAmount: canceledSubscriptions.reduce((sum, row) => sum + row.monthlyAmount, 0),
    monthCanceledCount: canceledSubscriptions.length,
    totalSavedAmount: relevant.reduce((sum, row) => sum + row.savedSoFar, 0),
    yearlyProjectedAmount: relevant.reduce((sum, row) => sum + row.monthlyAmount * 12, 0),
    canceledSubscriptions,
    estimatedFromSubscriptions: true,
  };
}

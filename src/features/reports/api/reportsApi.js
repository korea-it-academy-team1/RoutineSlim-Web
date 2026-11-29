import { apiRequest } from "../../../shared/api/apiClient";
import { getTodayDate } from "../../../shared/lib/format";

export function getExpenseSummary() {
  return apiRequest("/api/v1/expenses/summary");
}

export function getCurrentMonthlyReport() {
  return getMonthlyReport(getTodayDate().slice(0, 7));
}

export function getMonthlyReport(month) {
  return apiRequest(getMonthlyReportPath(month));
}

export function getMonthlyReportPath(month) {
  return "/api/v1/reports/monthly?month=" + month;
}

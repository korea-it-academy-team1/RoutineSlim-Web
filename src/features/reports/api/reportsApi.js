import { apiRequest } from "../../../shared/api/apiClient";

export function getExpenseSummary() {
  return apiRequest("/api/v1/expenses/summary");
}

export function getMonthlyReport(month) {
  return apiRequest(getMonthlyReportPath(month));
}

export function getMonthlyReportPath(month) {
  return "/api/v1/reports/monthly?month=" + month;
}

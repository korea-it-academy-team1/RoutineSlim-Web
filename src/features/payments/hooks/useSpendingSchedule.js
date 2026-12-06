import { useEffect } from "react";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import { getTodayDate } from "../../../shared/lib/format";
import { getCalendarEventsPath } from "../api/paymentsApi";
import { calendarSpendingStatus, summarizeCalendarSpending } from "../utils/calendarSpending";

export function useSpendingSchedule(history) {
  const today = getTodayDate();
  const month = today.slice(0, 7);
  const [year, monthNumber] = month.split("-");
  const path = history.some((entry) => entry.month === month)
    ? getCalendarEventsPath(year, monthNumber)
    : null;
  const { data, error, reload } = useApiResource(path);
  useEffect(() => {
    if (!path) return;
    const refresh = () => {
      if (!document.hidden) reload().catch(() => {});
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("routineslim:subscriptions", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("routineslim:subscriptions", refresh);
    };
  }, [path, reload]);

  if (!Array.isArray(data)) return { schedule: null, scheduleError: Boolean(path && error) };
  return {
    schedule: { month, today, ...summarizeCalendarSpending(data, month, today) },
    upcomingEvents: data.filter(
      (event) =>
        event.date?.startsWith(month + "-") &&
        Number.isFinite(event.amount) &&
        calendarSpendingStatus(event, today) === "upcoming",
    ),
    scheduleError: false,
  };
}

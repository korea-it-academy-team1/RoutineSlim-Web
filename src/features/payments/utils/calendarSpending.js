export function calendarSpendingStatus(event, today) {
  if (event.projected === false) return "recorded";
  return event.date <= today ? "overdue" : "upcoming";
}

export function summarizeCalendarSpending(events, month, today) {
  const totals = { recorded: 0, upcoming: 0, overdue: 0 };
  for (const event of events) {
    if (!event.date?.startsWith(month + "-") || !Number.isFinite(event.amount)) continue;
    totals[calendarSpendingStatus(event, today)] += event.amount;
  }
  return totals;
}

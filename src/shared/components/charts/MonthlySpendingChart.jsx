import React from "react";
import { formatWon } from "../../lib/format";
export default function MonthlySpendingChart({
  history = [],
  onMonthSelect,
  selectedMonth,
  schedule,
}) {
  const Column = onMonthSelect ? "button" : "div";
  const max = Math.max(
    1,
    ...history.map(
      (entry) =>
        (Number(entry.amount) || 0) + (entry.month === schedule?.month ? schedule.upcoming : 0),
    ),
  );
  return (
    <div>
      <div
        className="spending-bars"
        role={onMonthSelect || schedule ? "group" : "img"}
        aria-label="최근 월별 청구 기록 합계"
      >
        {history.map((x) => {
          const upcoming = x.month === schedule?.month ? schedule.upcoming : null;
          const label = `${x.month} 청구 기록 ${formatWon(x.amount)}${upcoming == null ? "" : `, 결제 예정 ${formatWon(upcoming)}`}`;
          return (
            <Column
              className={`spending-bar-column${schedule ? " spending-bar-column--comparison" : ""}`}
              key={x.month}
              {...(onMonthSelect && {
                type: "button",
                "aria-label": `${label} 보기`,
                ...(selectedMonth && { "aria-pressed": selectedMonth === x.month }),
                onClick: () => onMonthSelect(x.month),
              })}
            >
              <span className="spending-bar-values">
                <span className="spending-recorded-value">
                  <span className="sr-only">청구 기록 </span>
                  {formatWon(x.amount)}
                </span>
                {upcoming != null && (
                  <span className="spending-upcoming-value">
                    <span className="sr-only">미지출 예정액 </span>
                    {formatWon(upcoming)}
                  </span>
                )}
              </span>
              <span className="spending-bar-track" aria-hidden="true">
                <i style={{ height: `${(Number(x.amount) / max) * 100}%` }} />
                {schedule && (
                  <i
                    className="spending-upcoming-bar"
                    style={{ height: `${((upcoming ?? 0) / max) * 100}%` }}
                  />
                )}
              </span>
              <span>{x.month.slice(5)}월</span>
            </Column>
          );
        })}
      </div>
      {schedule ? (
        <>
          <div className="spending-chart-legend">
            <span>청구 기록</span>
            <span>미지출 예정액 · 내일부터</span>
          </div>
          {schedule.overdue > 0 && (
            <p className="muted">
              {schedule.today}까지 청구 기록 없음 · {formatWon(schedule.overdue)} 별도
            </p>
          )}
        </>
      ) : (
        <p className="muted chart-caption">저장된 청구 기록 기준 · 기록이 없는 월은 0원</p>
      )}
    </div>
  );
}

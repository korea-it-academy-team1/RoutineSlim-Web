import React from "react";
import { formatWon } from "../../lib/format";
import { categoryColor, categoryLabel } from "../../lib/spendingCategories";
export default function CategorySpendingChart({
  entries = [],
  label = "카테고리별 지출",
  showAmounts = false,
  emptyMessage = "등록된 지출이 없습니다.",
}) {
  const amounts = new Map();
  for (const entry of entries) {
    const amount = Number(entry.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const category = categoryLabel(entry.category);
    amounts.set(category, (amounts.get(category) ?? 0) + amount);
  }
  const rows = [...amounts].map(([category, amount]) => ({ category, amount }));
  if (showAmounts) rows.sort((a, b) => b.amount - a.amount);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  let position = 0;
  const stops = rows.map((row) => {
    const start = position;
    position += (Number(row.amount) / total) * 100;
    return `${categoryColor(row.category)} ${start}% ${position}%`;
  });
  return (
    <div className="donut-summary">
      <div
        className="spending-donut"
        role="img"
        aria-label={`${label}, 합계 ${formatWon(total)}`}
        style={{
          background: total ? `conic-gradient(${stops.join(",")})` : "#efedf7",
        }}
      >
        <div>
          <small>총 지출</small>
          <strong>{formatWon(total)}</strong>
        </div>
      </div>
      {rows.length ? (
        <ul className={showAmounts ? "chart-legend chart-legend-amounts" : "chart-legend"}>
          {rows.map((row) => (
            <li key={row.category}>
              <i style={{ background: categoryColor(row.category) }} />
              <span>{row.category}</span>
              <b>
                {showAmounts && <span>{formatWon(row.amount)} · </span>}
                {Math.round((row.amount / total) * 100)}%
              </b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{emptyMessage}</p>
      )}
    </div>
  );
}

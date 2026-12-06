import CategoryBadge from "../../../shared/components/CategoryBadge";
import { categoryColor, classifySpendingCategory } from "../../../shared/lib/spendingCategories";
import { isActiveSubscriptionStatus } from "../../../shared/lib/subscriptionRules";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";
import { getApiConfig } from "../../../shared/api/apiConfig";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import { Status } from "../../../shared/components/PagePrimitives";
import React, { useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
export default function SpendingByCategoryPage() {
  const server = getApiConfig().mode === "server-dev";
  const [month, setMonth] = useState(() => getTodayDate().slice(0, 7));
  const [year, monthNumber] = month.split("-");
  const resource = useApiResource(
    server
      ? `/api/v1/calendar/events?year=${year}&month=${Number(monthNumber)}`
      : "/api/v1/subscriptions",
    { live: server },
  );
  const byCategory = new Map();
  for (const item of Array.isArray(resource.data) ? resource.data : []) {
    if (!server && !isActiveSubscriptionStatus(item.status)) continue;
    const category = classifySpendingCategory(item.category, item.name);
    const amount = server ? item.amount : monthlyAmount(item);
    const group = byCategory.get(category) ?? { amount: 0, services: new Map() };
    group.amount += amount;
    if (item.name) group.services.set(item.name, (group.services.get(item.name) ?? 0) + amount);
    byCategory.set(category, group);
  }
  const rows = [...byCategory].sort(([, first], [, second]) => second.amount - first.amount);
  const max = Math.max(1, ...rows.map(([, row]) => row.amount));
  const total = rows.reduce((sum, [, row]) => sum + row.amount, 0);
  return (
    <section>
      <div className="heading">
        <h1>지출 차트</h1>
        <p>
          {server
            ? "선택한 달의 결제 금액을 카테고리별로 비교합니다."
            : "활성 구독의 월 환산 금액을 카테고리별로 비교합니다."}
        </p>
      </div>
      <Status resource={resource} />
      <div className="panel">
        <div className="panel-heading">
          <h2>
            {server ? "카테고리별 결제 합계" : "카테고리별 월 예상 지출"} ·{" "}
            {resource.data ? formatWon(total) : "—"}
          </h2>
          {server && (
            <input
              aria-label="지출 조회 월"
              type="month"
              value={month}
              onChange={(event) => {
                if (event.target.value) setMonth(event.target.value);
              }}
            />
          )}
        </div>
        {rows.length
          ? rows.map(([category, { amount, services }]) => (
              <div className="chart-row" key={category}>
                <div className="chart-label">
                  <CategoryBadge category={category} />
                  <span>{formatWon(Math.round(amount))}</span>
                </div>
                <div className="chart-track">
                  <div
                    className="chart-fill"
                    style={{
                      width: (amount / max) * 100 + "%",
                      background: categoryColor(category),
                    }}
                  />
                </div>
                {services.size > 0 && (
                  <details>
                    <summary>서비스별 결제 내역</summary>
                    {[...services].map(([name, serviceAmount]) => (
                      <div className="item" key={name}>
                        <span>{name}</span>
                        <span>{formatWon(serviceAmount)}</span>
                      </div>
                    ))}
                  </details>
                )}
              </div>
            ))
          : resource.data && <p className="muted">표시할 결제 금액이 없습니다.</p>}
        <p className="muted">
          {server
            ? "지난달은 실제 청구, 이번 달은 실제 청구와 남은 예정, 다음 달부터는 예정 결제를 표시합니다."
            : "연간 결제는 12개월로 나눈 예상 월 비용입니다. 실제 결제 기록과 다를 수 있습니다."}
        </p>
      </div>
    </section>
  );
}

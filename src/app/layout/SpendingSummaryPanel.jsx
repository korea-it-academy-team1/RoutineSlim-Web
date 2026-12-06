import CategoryBadge from "../../shared/components/CategoryBadge";
import React, { useEffect } from "react";
import { useApiResource } from "../../shared/hooks/useApiResource";
import { formatWon } from "../../shared/lib/format";
import CategorySpendingChart from "../../shared/components/charts/CategorySpendingChart";
import ServiceBadge from "../../features/subscriptions/components/ServiceBadge";

export default function SpendingSummaryPanel({ page, navigate, children }) {
  const breakdown = page === "insights";
  const { data, error, reload } = useApiResource(
    breakdown ? "/api/v1/expenses/summary" : "/api/v1/reminders",
    { live: true },
  );
  useEffect(() => {
    const refresh = () => reload({ background: true }).catch(() => {});
    window.addEventListener("routineslim:subscriptions", refresh);
    return () => window.removeEventListener("routineslim:subscriptions", refresh);
  }, [reload]);

  const reminders =
    !breakdown && Array.isArray(data) ? data.filter((item) => item.daysUntil <= 7).slice(0, 5) : [];

  return (
    <aside className="overview-rail" aria-label={breakdown ? "구독 현황" : "결제와 절약"}>
      <section className={`panel${breakdown ? " rail-summary" : ""}`}>
        <div className="panel-heading">
          <h2>{breakdown ? "나의 구독 현황" : "다가오는 결제"}</h2>
          {!breakdown && (
            <button className="text-action" onClick={() => navigate("calendar")}>
              캘린더 보기
            </button>
          )}
        </div>
        {error ? (
          <p className="error">{error}</p>
        ) : !data ? (
          <p className="muted">불러오는 중...</p>
        ) : breakdown ? (
          <>
            <strong className="rail-total">{formatWon(data.monthlyTotal)}</strong>
            <p className="muted">월 예상 구독료 · {data.subscriptionCount || 0}개 서비스</p>
            <CategorySpendingChart
              entries={Object.entries(data.byCategory || {}).map(([category, amount]) => ({
                category,
                amount,
              }))}
            />
          </>
        ) : reminders.length ? (
          reminders.map((item) => (
            <div className="rail-payment" key={`${item.subscriptionId}-${item.date}`}>
              <ServiceBadge name={item.name} />
              <div>
                <b>{item.name}</b>
                {item.category && <CategoryBadge category={item.category} />}
                <small>
                  {item.date} · {item.daysUntil === 0 ? "오늘" : `${item.daysUntil}일 후`}
                </small>
              </div>
              <strong>{formatWon(item.amount)}</strong>
            </div>
          ))
        ) : (
          <p className="muted">7일 이내 결제 예정이 없습니다.</p>
        )}
      </section>
      {children}
    </aside>
  );
}

import CategoryBadge from "../../shared/components/CategoryBadge";
import React, { useEffect } from "react";
import { useApiResource } from "../../shared/hooks/useApiResource";
import { formatWon } from "../../shared/lib/format";
import ServiceBadge from "../../features/subscriptions/components/ServiceBadge";

export default function SpendingSummaryPanel({ navigate, children }) {
  const { data, error, reload } = useApiResource("/api/v1/reminders", { live: true });
  useEffect(() => {
    const refresh = () => reload({ background: true }).catch(() => {});
    window.addEventListener("routineslim:subscriptions", refresh);
    return () => window.removeEventListener("routineslim:subscriptions", refresh);
  }, [reload]);

  const reminders = Array.isArray(data)
    ? data.filter((item) => item.daysUntil <= 7).slice(0, 5)
    : [];

  return (
    <aside className="overview-rail" aria-label="결제와 절약">
      <section className="panel">
        <div className="panel-heading">
          <h2>다가오는 결제</h2>
          <button className="text-action" onClick={() => navigate("calendar")}>
            캘린더 보기
          </button>
        </div>
        {error ? (
          <p className="error">{error}</p>
        ) : !data ? (
          <p className="muted">불러오는 중...</p>
        ) : reminders.length ? (
          reminders.map((item) => (
            <button
              type="button"
              className="rail-payment workspace-payment-link"
              key={`${item.subscriptionId}-${item.date}`}
              onClick={() => navigate("calendar", item.date)}
            >
              <ServiceBadge name={item.name} />
              <span className="workspace-payment-label">
                <b>{item.name}</b>
                {item.category && <CategoryBadge category={item.category} />}
                <small>
                  {item.date} · {item.daysUntil === 0 ? "오늘" : `${item.daysUntil}일 후`}
                </small>
              </span>
              <strong>{formatWon(item.amount)}</strong>
            </button>
          ))
        ) : (
          <p className="muted">7일 이내 결제 예정이 없습니다.</p>
        )}
      </section>
      {children}
    </aside>
  );
}

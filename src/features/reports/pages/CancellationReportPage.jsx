import CategoryBadge from "../../../shared/components/CategoryBadge";
import React, { useState } from "react";
import { Status } from "../../../shared/components/PagePrimitives";
import { dateText, formatWon, getTodayDate } from "../../../shared/lib/format";
import { shiftMonth } from "../../../shared/lib/billingCalendar";
import { exportCsv } from "../../../shared/lib/csvExport";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import ServiceBadge from "../../subscriptions/components/ServiceBadge";
import { getCancellationReportPath } from "../api/reportsApi";
import "./cancellationReportPage.css";

export default function CancellationReportPage({ navigate }) {
  const current = getTodayDate().slice(0, 7);
  const [month, setMonth] = useState(current);
  const resource = useApiResource(getCancellationReportPath(month), { live: true });
  const report = resource.data;
  const rows = report?.canceledSubscriptions ?? [];
  const validComparison =
    Number.isFinite(report?.beforeMonthlyTotal) && Number.isFinite(report?.afterMonthlyTotal);
  const latest = report?.latestCanceledMonth ?? report?.firstMonth;

  function download() {
    try {
      exportCsv(
        `RoutineSlim-해지-절약-${month}.csv`,
        ["구독", "해지일", "분류", "월 환산 절약액"],
        rows.map((row) => [
          row.name,
          dateText(row.canceledAt),
          row.category ?? "",
          row.monthlyAmount,
        ]),
      );
    } catch {
      resource.setError("해지 내역 파일을 저장하지 못했습니다.");
    }
  }

  return (
    <section className="feature-page cancellation-report">
      <header className="cancellation-heading">
        <div>
          <h1>해지 절약 리포트</h1>
          <p>구독을 해지한 뒤 내 고정비가 얼마나 줄어드는지 확인하세요.</p>
        </div>
        <div className="cancellation-month" aria-label="조회 월 선택">
          <button
            type="button"
            aria-label="이전 달"
            disabled={month <= "1900-01"}
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            ‹
          </button>
          <input
            aria-label="해지 리포트 월"
            type="month"
            min="1900-01"
            max={current}
            value={month}
            onChange={(event) => {
              if (event.target.value && event.target.validity.valid) setMonth(event.target.value);
            }}
          />
          <button
            type="button"
            aria-label="다음 달"
            disabled={month >= current}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            ›
          </button>
        </div>
      </header>
      <Status resource={resource} />
      {report && (
        <>
          <section className="cancellation-summary" aria-label="예상 절약 요약">
            <div className="cancellation-lead">
              <h2>{Number(month.slice(5))}월 해지로 줄인 월 고정비</h2>
              <strong>{formatWon(report.monthSavedAmount)}</strong>
              <span>이달 해지 {report.monthCanceledCount}건 기준</span>
              {validComparison && (
                <p>
                  해지 전 {formatWon(report.beforeMonthlyTotal)} → 해지 후{" "}
                  {formatWon(report.afterMonthlyTotal)}
                </p>
              )}
            </div>
            <div>
              <h2>이달까지 누적 예상액</h2>
              <strong>{formatWon(report.totalSavedAmount)}</strong>
              <span>각 해지 월부터 조회 월까지 합산</span>
            </div>
            <div>
              <h2>연간 환산 절약액</h2>
              <strong>{formatWon(report.yearlyProjectedAmount)}</strong>
              <span>조회 월까지 해지한 구독의 월 환산액 × 12</span>
            </div>
          </section>
          <section className="cancellation-records" aria-label="해지 내역">
            <header>
              <h2>{Number(month.slice(5))}월 해지 내역</h2>
              {rows.length > 0 && (
                <button type="button" className="secondary small" onClick={download}>
                  해지 내역 CSV
                </button>
              )}
            </header>
            {rows.length ? (
              <ul className="cancellation-rows">
                {rows.map((row) => (
                  <li key={row.subscriptionId}>
                    <ServiceBadge name={row.name} />
                    <div>
                      <b>{row.name}</b>
                      <span>
                        {dateText(row.canceledAt)}
                        {row.category && (
                          <>
                            {" "}
                            · <CategoryBadge category={row.category} />
                          </>
                        )}
                      </span>
                    </div>
                    <strong>월 {formatWon(row.monthlyAmount)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="cancellation-empty">
                <h3>이달에 해지한 구독이 없습니다</h3>
                <p>구독 관리에서 해지 상태로 기록한 항목을 여기서 확인할 수 있습니다.</p>
                <div>
                  {latest && latest !== month && latest <= current && (
                    <button type="button" className="secondary" onClick={() => setMonth(latest)}>
                      해지 기록이 있는 달 보기
                    </button>
                  )}
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => navigate("subscriptions")}
                  >
                    구독 관리로 이동
                  </button>
                </div>
              </div>
            )}
            <details className="cancellation-calculation">
              <summary>예상 절약액은 어떻게 계산하나요?</summary>
              <p>
                {report.estimatedFromSubscriptions
                  ? "서버에 남아 있는 해지 구독의 월 환산액을 해지한 달부터 합산합니다. 무료체험 종료일까지 해지한 구독은 계산에서 제외됩니다."
                  : "각 구독의 월 환산액을 해지한 달부터 조회 월까지 합산합니다."}{" "}
                실제 결제 취소나 환불 금액은 포함하지 않습니다.
              </p>
            </details>
            <button type="button" className="secondary small" onClick={() => navigate("savings")}>
              절약 분석 보기 →
            </button>
          </section>
        </>
      )}
    </section>
  );
}

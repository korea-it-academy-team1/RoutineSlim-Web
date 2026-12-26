import * as reportsApi from "../api/reportsApi";
import MonthlySpendingChart from "../../../shared/components/charts/MonthlySpendingChart";
import CategorySpendingChart from "../../../shared/components/charts/CategorySpendingChart";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import { exportCsv } from "../../../shared/lib/csvExport";
import { Heading, Status, Stats } from "../../../shared/components/PagePrimitives";
export default function MonthlyReportPage({ navigate }) {
  const [month, setMonth] = useState(getTodayDate().slice(0, 7)),
    resource = useApiResource(reportsApi.getMonthlyReportPath(month), { live: true }),
    resourceData = resource.data;
  const [chartHistory, setChartHistory] = useState(null);
  const history =
    chartHistory?.map(
      (entry) => resourceData?.history?.find((row) => row.month === entry.month) ?? entry,
    ) ?? resourceData?.history;
  const [year, monthNumber] = month.split("-");

  function selectMonth(nextMonth) {
    if (!nextMonth || nextMonth === month) return;
    setChartHistory((history ?? []).some((entry) => entry.month === nextMonth) ? history : null);
    setMonth(nextMonth);
  }
  const estimatePath =
    resource.error && !resource.retryable
      ? `/api/v1/calendar/events?year=${year}&month=${Number(monthNumber)}&estimate=1`
      : null;
  const estimate = useApiResource(estimatePath);
  return (
    <section className="feature-page">
      <Heading
        title="월간 결산"
        description="청구 기록 합계는 등록된 결제일과 금액으로 생성된 청구 기록의 합계입니다. 카드나 계좌의 출금 여부는 확인하지 않습니다."
      >
        <input
          aria-label="결산 월"
          type="month"
          required
          value={month}
          onChange={(event) => selectMonth(event.target.value)}
        />
        <button
          className="secondary"
          disabled={!resourceData?.paymentCount}
          onClick={() =>
            exportCsv(
              "RoutineSlim-" + month + ".csv",
              ["카테고리", "청구 기록 합계"],
              resourceData.categories.map((x) => [x.category, x.amount]),
            )
          }
        >
          CSV 내보내기
        </button>
        {navigate && (
          <button type="button" className="secondary" onClick={() => navigate("payments", month)}>
            이달 결제 내역
          </button>
        )}
      </Heading>
      <Status resource={resource} />
      {estimatePath && (
        <section className="panel">
          <h2>선택한 달 예상 구독료</h2>
          <p className="muted">
            현재 등록된 구독 일정으로 계산한 금액입니다. 지난 결제 및 해지 이력은 반영되지 않습니다.
          </p>
          <Status resource={estimate} />
          {estimate.data && (
            <p>
              <strong>
                {formatWon(estimate.data.reduce((total, event) => total + event.amount, 0))}
              </strong>
            </p>
          )}
        </section>
      )}
      {resourceData && (
        <>
          <div className="feature-month-summary">
            <span>선택한 달의 변화</span>
            <h2>
              {!resourceData.hasPrevious
                ? "이전 달의 기록이 없어 지출을 비교할 수 없습니다."
                : resourceData.difference === 0
                  ? "지난달과 지출이 같아요."
                  : month === getTodayDate().slice(0, 7)
                    ? `아직 이번 달이 끝나지 않았어요. 지금까지 지난달보다 ${formatWon(Math.abs(resourceData.difference))} ${resourceData.difference < 0 ? "적어요" : "많아요"}.`
                    : resourceData.difference < 0
                      ? `지난달보다 ${formatWon(-resourceData.difference)} 줄었어요.`
                      : `지난달보다 ${formatWon(resourceData.difference)} 늘었어요.`}
            </h2>
            <p>
              이미 저장된 청구 기록은 구독을 해지해도 남습니다. 예상 구독료는 앞으로 낼 금액을
              추정한 값입니다.
            </p>
          </div>
          <Stats
            items={[
              ["선택 월 청구 기록 합계", formatWon(resourceData.total)],
              [
                "이전 달 청구 기록 합계",
                resourceData.hasPrevious ? formatWon(resourceData.previousTotal) : "기록 없음",
              ],
              ["결제 기록", resourceData.paymentCount + "건"],
            ]}
          />
        </>
      )}
      {((Array.isArray(history) && history.length > 0) || resourceData) && (
        <div className="feature-split">
          <section className="panel">
            <h2>최근 6개월 청구 기록 합계</h2>
            <MonthlySpendingChart
              history={history}
              selectedMonth={month}
              onMonthSelect={selectMonth}
            />
            <p className="muted">막대를 누르면 해당 월의 카테고리별 지출을 볼 수 있습니다.</p>
          </section>
          <aside>
            <section className="panel" aria-labelledby="monthly-category-heading">
              <h2 id="monthly-category-heading">
                {year}년 {Number(monthNumber)}월 카테고리별 지출
              </h2>
              <div aria-live="polite" aria-busy={resource.loading}>
                {resourceData ? (
                  <CategorySpendingChart
                    entries={resourceData.categories}
                    label={`${year}년 ${Number(monthNumber)}월 카테고리별 지출`}
                    emptyMessage="선택한 달의 결제 기록이 없습니다."
                    showAmounts
                  />
                ) : (
                  <p className="muted">
                    {resource.error
                      ? "카테고리별 지출을 불러오지 못했습니다."
                      : "카테고리별 지출을 불러오는 중입니다."}
                  </p>
                )}
              </div>
            </section>
            <section className="panel">
              <h2>절약 목표</h2>
              <button className="secondary" onClick={() => navigate("goals")}>
                절약 목표 세우기 →
              </button>
            </section>
          </aside>
        </div>
      )}
    </section>
  );
}

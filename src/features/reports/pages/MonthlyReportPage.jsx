import * as reportsApi from "../api/reportsApi";
import MonthlySpendingChart from "../../../shared/components/charts/MonthlySpendingChart";
import CategorySpendingChart from "../../../shared/components/charts/CategorySpendingChart";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import { exportCsv } from "../../../shared/lib/csvExport";
import { Heading, Status, Stats, Empty } from "../../../shared/components/PagePrimitives";
export default function MonthlyReportPage({ navigate }) {
  const [month, setMonth] = useState(getTodayDate().slice(0, 7)),
    resource = useApiResource(reportsApi.getMonthlyReportPath(month)),
    resourceData = resource.data;
  const [year, monthNumber] = month.split("-");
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
          onChange={(e) => {
            if (e.target.value) setMonth(e.target.value);
          }}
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
          <div className="feature-split">
            <section className="panel">
              <h2>최근 6개월 청구 기록 합계</h2>
              <MonthlySpendingChart history={resourceData.history} />
              <p className="muted">결제 기록이 없는 달은 합계가 0원으로 표시됩니다.</p>
            </section>
            <aside>
              <section className="panel">
                <h2>카테고리별 지출</h2>
                <CategorySpendingChart entries={resourceData.categories} />
                {resourceData.categories.length ? (
                  resourceData.categories.map((x) => (
                    <div className="item" key={x.category}>
                      <span>{x.category}</span>
                      <b>{formatWon(x.amount)}</b>
                    </div>
                  ))
                ) : (
                  <Empty>선택한 달의 결제 기록이 없습니다.</Empty>
                )}
                <p className="muted">연결된 구독의 카테고리를 기준으로 분류합니다.</p>
              </section>
              <section className="panel">
                <h2>다음 달도 가볍게</h2>
                <p className="muted">달성 가능한 절약 목표를 정해보세요.</p>
                <button className="secondary" onClick={() => navigate("goals")}>
                  절약 목표 세우기 →
                </button>
              </section>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}

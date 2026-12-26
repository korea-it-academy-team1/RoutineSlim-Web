import CategoryBadge from "../../../shared/components/CategoryBadge";
import { useSpendingSchedule } from "../../payments/hooks/useSpendingSchedule";
import * as reportsApi from "../../reports/api/reportsApi";
import * as savingsApi from "../../savings/api/savingsApi";
import * as subscriptionsApi from "../../subscriptions/api/subscriptionsApi";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import DashboardSavingsCard from "../components/DraggableSavingsCard";
import { billingCycleLabel } from "../../subscriptions/utils/billingCycle";
import { isBillableStatus } from "../../../shared/lib/subscriptionRules";
import { SUBSCRIPTION_STATUS_LABELS } from "../../subscriptions/utils/subscriptionStatus";
import { getMonthlyPaymentSummary } from "../../payments/api/paymentsApi";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import ServiceBadge from "../../subscriptions/components/ServiceBadge";
import MonthlySpendingChart from "../../../shared/components/charts/MonthlySpendingChart";
export default function DashboardPage({ navigate, railSlot, savedId = null }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadVersion = useRef(0);
  const loadingDashboard = useRef(false);
  const reportMonth = useRef(null);
  async function loadDashboard() {
    loadingDashboard.current = true;
    const version = ++loadVersion.current;
    setLoading(true);
    setError("");
    const month = getTodayDate().slice(0, 7);
    const results = await Promise.allSettled([
      reportsApi.getExpenseSummary(),
      savingsApi.getSavingsSummary(),
      subscriptionsApi.getSubscriptions(),
      reportsApi.getMonthlyReport(month),
    ]);
    if (version !== loadVersion.current) return;
    const values = results.map((result) => (result.status === "fulfilled" ? result.value : null));
    reportMonth.current = values[3] ? month : null;
    setData({
      expense: values[0],
      savings: values[1],
      subscriptions: Array.isArray(values[2]) ? values[2] : null,
      report: values[3],
      reportUnavailable: results[3].reason?.code === "API_NOT_AVAILABLE",
    });
    if (
      results.some(
        (result) => result.status === "rejected" && result.reason?.code !== "API_NOT_AVAILABLE",
      )
    ) {
      setError("일부 정보를 불러오지 못했습니다. 확인할 수 없는 값은 —로 표시합니다.");
    }
    setLoading(false);
    loadingDashboard.current = false;
  }
  useEffect(() => {
    void loadDashboard();
    window.addEventListener("focus", loadDashboard);
    window.addEventListener("routineslim:subscriptions", loadDashboard);
    const timer = window.setInterval(async () => {
      if (document.hidden || loadingDashboard.current) return;
      loadingDashboard.current = true;
      const version = loadVersion.current;
      const [subscriptions, expense, savings] = await Promise.allSettled([
        subscriptionsApi.getSubscriptions(),
        reportsApi.getExpenseSummary(),
        savingsApi.getSavingsSummary(),
      ]);
      if (version !== loadVersion.current) return;
      loadingDashboard.current = false;
      setData(
        (current) =>
          current && {
            ...current,
            subscriptions:
              subscriptions.status === "fulfilled" && Array.isArray(subscriptions.value)
                ? subscriptions.value
                : current.subscriptions,
            expense: expense.status === "fulfilled" ? expense.value : current.expense,
            savings: savings.status === "fulfilled" ? savings.value : current.savings,
          },
      );
    }, 5000);
    let checkingPayments = false;
    const paymentTimer = window.setInterval(async () => {
      if (document.hidden || loadingDashboard.current || checkingPayments) return;
      const month = getTodayDate().slice(0, 7);
      if (reportMonth.current !== month) {
        void loadDashboard();
        return;
      }
      checkingPayments = true;
      const version = loadVersion.current;
      try {
        const summary = await getMonthlyPaymentSummary(month);
        const total = summary?.total ?? summary?.actualPaid;
        if (version !== loadVersion.current || !Number.isFinite(total)) return;
        setData((current) => {
          if (!current?.report || !Array.isArray(current.report.history)) return current;
          const history = current.report.history.filter((entry) => entry.month !== month);
          return {
            ...current,
            report: {
              ...current.report,
              total,
              history: [...history, { month, amount: total }].slice(-6),
            },
          };
        });
      } catch {
        // Keep the last successful report visible during a temporary connection failure.
      } finally {
        checkingPayments = false;
      }
    }, 30000);
    return () => {
      loadVersion.current++;
      window.clearInterval(paymentTimer);
      window.clearInterval(timer);
      window.removeEventListener("routineslim:subscriptions", loadDashboard);
      window.removeEventListener("focus", loadDashboard);
    };
  }, []);
  const displayAmount = (value) => (value == null ? "—" : formatWon(value));
  const currentSubscriptions = data?.subscriptions?.filter((item) => isBillableStatus(item.status));
  // The subscription just saved from a receipt goes first so it is visible in the short list.
  const savedSubscription = savedId && currentSubscriptions?.find((item) => item.id === savedId);
  const listedSubscriptions = savedSubscription
    ? [savedSubscription, ...currentSubscriptions.filter((item) => item !== savedSubscription)]
    : currentSubscriptions;
  const count = data?.expense?.subscriptionCount ?? currentSubscriptions?.length;
  const month = getTodayDate().slice(0, 7);
  const history = Array.isArray(data?.report?.history) ? data.report.history : [];
  const { schedule, scheduleError } = useSpendingSchedule(history);
  const recordedTotal = history.find((entry) => entry.month === month)?.amount;
  return (
    <section className="dashboard-page">
      {railSlot &&
        data &&
        createPortal(
          <DashboardSavingsCard subscriptions={data.subscriptions} navigate={navigate} />,
          railSlot,
        )}
      <div className="heading dashboard-heading">
        <div>
          <h1>내 구독 한눈에 보기</h1>
        </div>
        <button className="primary" onClick={() => navigate("subscriptions", "new")}>
          ＋ 구독 등록
        </button>
      </div>
      {savedSubscription && (
        <p className="feature-note" role="status">
          {savedSubscription.name} 구독을 저장했습니다. 아래 목록 맨 위에서 확인할 수 있어요.
        </p>
      )}
      {error && (
        <div>
          <p className="error" role="alert">
            {error}
          </p>
          <button
            type="button"
            className="secondary small"
            disabled={loading}
            onClick={loadDashboard}
          >
            다시 불러오기
          </button>
        </div>
      )}
      {loading && (
        <p role="status" aria-live="polite">
          불러오는 중...
        </p>
      )}
      {data && (
        <>
          <div className="stats">
            <article className="stat">
              <span>
                현재 구독 월 예상액 <i>₩</i>
              </span>
              <strong>{displayAmount(data.expense?.monthlyTotal)}</strong>
              <small>등록한 구독의 월 환산 금액</small>
            </article>
            <article className="stat">
              <span>
                연간 예상 구독료 <i>↗</i>
              </span>
              <strong>{displayAmount(data.expense?.annualTotal)}</strong>
              <small>한 해의 고정비를 미리 확인해요</small>
            </article>
            <article className="stat">
              <span>
                관리 중인 구독 <i>▦</i>
              </span>
              <strong>{count == null ? "—" : `${count}개`}</strong>
              <small>이용 중 및 무료 체험</small>
            </article>
            <article className="stat">
              <span>
                연간 절약 가능 금액 <i>✦</i>
              </span>
              <strong>{displayAmount(data.savings?.annualPotentialSavings)}</strong>
              <small>
                {data.savings?.reviewStoredLocally
                  ? "이 브라우저의 절약 검토 기준"
                  : "절약 검토 구독 기준 예상액"}
              </small>
            </article>
          </div>
          <section className="panel">
            <div className="panel-heading">
              <h2>
                내 구독 서비스{" "}
                <span className="count-chip">{currentSubscriptions?.length ?? "—"}</span>
              </h2>
              <button className="text-action" onClick={() => navigate("subscriptions")}>
                전체 관리 →
              </button>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>서비스</th>
                    <th>카테고리</th>
                    <th>결제 주기</th>
                    <th>금액</th>
                    <th>상태</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(listedSubscriptions || []).slice(0, 8).map((x) => (
                    <tr key={x.id}>
                      <td>
                        <span className="service-name">
                          <ServiceBadge name={x.name} />
                          <b>{x.name}</b>
                        </span>
                      </td>
                      <td>
                        <CategoryBadge category={x.category} />
                      </td>
                      <td>{billingCycleLabel(x.cycle, x.cycleInterval)}</td>
                      <td>
                        <b>{formatWon(x.amount)}</b>
                      </td>
                      <td>
                        <span
                          className={"status-pill " + (x.status === "review" ? "review" : "active")}
                        >
                          {SUBSCRIPTION_STATUS_LABELS[x.status]}
                        </span>
                      </td>
                      <td>
                        <button
                          className="text-action"
                          onClick={() => navigate("subscription-detail", x.id)}
                        >
                          상세 →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {currentSubscriptions?.length === 0 && (
              <div className="designed-empty">
                <span>▦</span>
                <h3>첫 구독을 등록해보세요</h3>
                <p>서비스를 추가하면 지출 분석이 여기에 표시됩니다.</p>
                <button className="secondary" onClick={() => navigate("subscriptions", "new")}>
                  첫 구독 등록
                </button>
              </div>
            )}
            {data.subscriptions === null && (
              <p className="muted">구독 목록을 불러오지 못했습니다.</p>
            )}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>월별 청구 기록과 결제 예정액</h2>
              <button className="text-action" onClick={() => navigate("monthly")}>
                월간 결산 보기 →
              </button>
            </div>
            <p className="muted">
              RoutineSlim이 등록된 결제일과 금액으로 만든 청구 기록의 월별 합계입니다. 카드나
              계좌에서 실제로 출금된 금액은 확인하지 않습니다.
            </p>
            <p>
              <strong>
                {Number(month.slice(5))}월 청구 기록 합계 · {displayAmount(recordedTotal)}
              </strong>
            </p>
            {scheduleError && <p className="muted">결제 예정액을 불러오지 못했습니다.</p>}
            {data.report ? (
              <MonthlySpendingChart
                history={history}
                schedule={schedule}
                onMonthSelect={(selectedMonth) => navigate("payments", selectedMonth)}
              />
            ) : (
              <p className="muted">
                {data.reportUnavailable
                  ? "연결된 서버에서 청구 기록을 조회할 수 없습니다."
                  : "청구 기록을 불러오지 못했습니다."}
              </p>
            )}
          </section>
        </>
      )}
    </section>
  );
}

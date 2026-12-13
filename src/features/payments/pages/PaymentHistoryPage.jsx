import CategoryBadge from "../../../shared/components/CategoryBadge";
import { useSpendingSchedule } from "../hooks/useSpendingSchedule";
import { getApiConfig } from "../../../shared/api/apiConfig";
import * as subscriptionsApi from "../../subscriptions/api/subscriptionsApi";
import { getMonthlyReportPath } from "../../reports/api/reportsApi";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import * as paymentsApi from "../api/paymentsApi";
import MonthlySpendingChart from "../../../shared/components/charts/MonthlySpendingChart";
import { exportCsv } from "../../../shared/lib/csvExport";
import React, { useEffect, useState, useRef } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
export default function PaymentHistoryPage({ initialMonth } = {}) {
  const readOnly = getApiConfig().mode === "server-dev";
  const loadVersion = useRef(0);
  const detailsPanel = useRef(null);
  const [subscriptions, setSubscriptions] = useState([]);
  useEffect(() => {
    if (readOnly) return;
    let active = true;
    subscriptionsApi
      .getSubscriptions()
      .then((rows) => {
        if (active) setSubscriptions(rows);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [readOnly]);
  const [editing, setEditing] = useState(null),
    [busy, setBusy] = useState(false),
    [subscriptionId, setSubscriptionId] = useState(null),
    [month, setMonth] = useState(
      /^\d{4}-(0[1-9]|1[0-2])$/.test(initialMonth ?? "")
        ? initialMonth
        : getTodayDate().slice(0, 7),
    ),
    [paymentResult, setPaymentResult] = useState(null),
    [loading, setLoading] = useState(true),
    [description, setDescription] = useState(""),
    [amount, setAmount] = useState(""),
    [paidOn, setPaidOn] = useState(getTodayDate()),
    [paymentSearch, setPaymentSearch] = useState(""),
    [error, setError] = useState("");
  const items = paymentResult?.month === month ? paymentResult.rows : null;
  const visible = items?.filter((item) =>
    `${item.description} ${item.category || ""}`
      .toLowerCase()
      .includes(paymentSearch.trim().toLowerCase()),
  );
  const total = items ? formatWon(items.reduce((sum, x) => sum + x.amount, 0)) : "—";
  const [chartMonth, setChartMonth] = useState(month);
  const {
    data: report,
    error: reportError,
    reload: reloadReport,
  } = useApiResource(getMonthlyReportPath(chartMonth));
  const history = Array.isArray(report?.history) ? report.history : [];
  const { schedule, upcomingEvents, scheduleError } = useSpendingSchedule(history);
  async function load() {
    const version = ++loadVersion.current;
    setLoading(true);
    setError("");
    try {
      const rows = await paymentsApi.getPayments(month);
      if (version === loadVersion.current) setPaymentResult({ month, rows });
    } catch (e) {
      if (version === loadVersion.current) {
        setPaymentResult(null);
        setError(e.message);
      }
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    return () => {
      loadVersion.current++;
    };
  }, [month]);
  function selectMonth(nextMonth) {
    if (busy) return;
    setMonth(nextMonth);
    detailsPanel.current?.scrollIntoView?.({ block: "nearest" });
  }

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await paymentsApi.savePayment(editing, subscriptionId, description, amount, paidOn);
      setEditing(null);
      setSubscriptionId(null);
      setDescription("");
      setAmount("");
      if (month !== paidOn.slice(0, 7)) setMonth(paidOn.slice(0, 7));
      else await load();
      void reloadReport({ background: true }).catch(() => {});
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id) {
    if (busy || !confirm("결제 내역을 삭제할까요?")) return;
    setBusy(true);
    try {
      await paymentsApi.deletePayment(id);
      await load();
      void reloadReport({ background: true }).catch(() => {});
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <div className="heading">
        <h1>결제 내역</h1>
        <p>
          {readOnly
            ? "등록된 결제일과 금액으로 생성된 청구 기록입니다. 카드나 계좌의 출금 여부는 확인하지 않습니다."
            : "예상 구독료와 별도로 실제 지출을 기록합니다."}
        </p>
      </div>
      <div className="stats budget-stats">
        <article className="stat">
          <span>선택 월 청구 기록 합계</span>
          <strong>{total}</strong>
        </article>
        <article className="stat">
          <span>결제 기록</span>
          <strong>{items ? `${items.length}건` : "—"}</strong>
        </article>
        {!readOnly && (
          <article className="stat">
            <span>연결된 구독 결제</span>
            <strong>{items ? `${items.filter((x) => x.subscriptionId).length}건` : "—"}</strong>
          </article>
        )}
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2>월별 청구 기록과 결제 예정액</h2>
          <span className="muted">최근 6개월</span>
        </div>
        {scheduleError && <p className="muted">결제 예정액을 불러오지 못했습니다.</p>}
        {Array.isArray(report?.history) ? (
          <>
            <MonthlySpendingChart
              history={history}
              schedule={schedule}
              selectedMonth={month}
              onMonthSelect={busy ? undefined : selectMonth}
            />
            <p className="muted">막대를 선택하면 아래 월별 내역이 바뀝니다.</p>
          </>
        ) : (
          <p className="muted">
            {report || reportError
              ? "월별 지출 추이를 불러오지 못했습니다."
              : "지출 추이를 불러오는 중입니다."}
          </p>
        )}
      </section>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!readOnly && (
        <div className="panel">
          <h2>{editing ? "결제 기록 수정" : "결제 기록 추가"}</h2>
          <form className="form-grid" onSubmit={save}>
            <label>
              연결할 구독
              <select
                aria-label="연결할 구독"
                value={subscriptionId || ""}
                onChange={(e) => {
                  const selected = subscriptions.find((item) => String(item.id) === e.target.value);
                  setSubscriptionId(selected?.id ?? null);
                }}
              >
                <option value="">연결 안 함</option>
                {subscriptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              결제 항목
              <input
                required
                maxLength={150}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <label>
              금액
              <input
                required
                type="number"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <label>
              결제 날짜
              <input
                required
                type="date"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
              />
            </label>
            <div className="form-actions">
              <button className="primary" disabled={busy}>
                {editing ? "수정 저장" : "등록"}
              </button>
              {editing && (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    setEditing(null);
                    setDescription("");
                    setAmount("");
                    setSubscriptionId(null);
                  }}
                >
                  취소
                </button>
              )}
            </div>
          </form>
        </div>
      )}
      <section className="panel" ref={detailsPanel} aria-labelledby="monthly-payment-details">
        <div className="panel-heading">
          <h2 id="monthly-payment-details">
            {month} 월별 내역 · {total}
          </h2>
          <div className="panel-tools">
            <button
              className="secondary small"
              disabled={!visible?.length || loading}
              onClick={() =>
                exportCsv(
                  `routineslim-payments-${month}.csv`,
                  ["결제 항목", "금액", "결제일"],
                  visible.map((x) => [x.description, x.amount, x.paidOn]),
                )
              }
            >
              CSV 내보내기
            </button>
            <input
              aria-label="결제 조회 월"
              type="month"
              value={month}
              disabled={busy}
              onChange={(e) => {
                const nextMonth = e.target.value;
                if (!nextMonth) return;
                setMonth(nextMonth);
                if (!history.some((entry) => entry.month === nextMonth)) setChartMonth(nextMonth);
              }}
            />
          </div>
        </div>
        {items?.length > 0 && (
          <div className="table-toolbar">
            <input
              type="search"
              aria-label="결제 내역 검색"
              placeholder="결제 항목 또는 카테고리 검색"
              value={paymentSearch}
              onChange={(event) => setPaymentSearch(event.target.value)}
            />
            {paymentSearch && (
              <button
                type="button"
                className="secondary small"
                onClick={() => setPaymentSearch("")}
              >
                검색 초기화
              </button>
            )}
            <span>{visible.length}건 표시</span>
          </div>
        )}
        {visible?.length ? (
          visible.map((x) => (
            <div className="item" key={x.id}>
              <div>
                <b>{x.description}</b>
                <p className="muted">
                  {x.paidOn}
                  {x.category && (
                    <>
                      {" "}
                      · <CategoryBadge category={x.category} />
                    </>
                  )}
                </p>
              </div>
              <strong>{formatWon(x.amount)}</strong>
              {!readOnly && (
                <>
                  <button
                    className="secondary small"
                    disabled={busy}
                    onClick={() => {
                      setEditing(x.id);
                      setSubscriptionId(x.subscriptionId);
                      setDescription(x.description);
                      setAmount(String(x.amount));
                      setPaidOn(x.paidOn);
                    }}
                  >
                    수정
                  </button>
                  <button className="danger small" disabled={busy} onClick={() => remove(x.id)}>
                    삭제
                  </button>
                </>
              )}
            </div>
          ))
        ) : items ? (
          <p className="muted">
            {items.length
              ? "검색 조건에 맞는 결제 내역이 없습니다."
              : "해당 월의 결제 내역이 없습니다."}
          </p>
        ) : loading ? (
          <p role="status">결제 내역을 불러오는 중입니다.</p>
        ) : (
          <button type="button" className="secondary small" onClick={load}>
            다시 불러오기
          </button>
        )}
        {schedule?.month === month && upcomingEvents?.length > 0 && (
          <section aria-labelledby="monthly-upcoming-details">
            <h3 id="monthly-upcoming-details">결제 예정 · {formatWon(schedule.upcoming)}</h3>
            {upcomingEvents.map((event) => (
              <div className="item" key={`${event.subscriptionId}:${event.date}`}>
                <div>
                  <b>{event.name}</b>
                  <p className="muted">
                    {event.date} · 예정
                    {event.category && (
                      <>
                        {" "}
                        · <CategoryBadge category={event.category} />
                      </>
                    )}
                  </p>
                </div>
                <strong>{formatWon(event.amount)}</strong>
              </div>
            ))}
          </section>
        )}
      </section>
      {readOnly && <p className="muted">결제 기록 추가·수정·삭제는 지원하지 않습니다.</p>}
    </section>
  );
}

import { billingCycleLabel } from "../utils/billingCycle";
import CategoryBadge from "../../../shared/components/CategoryBadge";
import { useSubscriptionEditor } from "../hooks/useSubscriptionEditor";
import SubscriptionStatusForm from "../components/SubscriptionStatusForm";
import { SUBSCRIPTION_STATUS_LABELS } from "../utils/subscriptionStatus";
import { getApiConfig } from "../../../shared/api/apiConfig";
import * as subscriptionsApi from "../api/subscriptionsApi";
import React, { useEffect, useState } from "react";
import { formatWon } from "../../../shared/lib/format";
import { exportCsv } from "../../../shared/lib/csvExport";
import ServiceBadge from "../components/ServiceBadge";
import SubscriptionEditor from "../components/SubscriptionEditor";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";
const sortBy = {
  name: (a, b) => a.name.localeCompare(b.name, "ko"),
  amount: (a, b) => monthlyAmount(b) - monthlyAmount(a),
  next: (a, b) => (a.nextBillingDate || "9999").localeCompare(b.nextBillingDate || "9999"),
};

export default function SubscriptionsPage({ onDetails, openNew = false }) {
  const serverMode = getApiConfig().mode === "server-dev";
  const [changingStatus, setChangingStatus] = useState(null);
  const [items, setItems] = useState([]),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("전체"),
    [status, setStatus] = useState("전체"),
    [sort, setSort] = useState("default"),
    [loading, setLoading] = useState(true),
    [loadError, setLoadError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const { openEditor, editorProps } = useSubscriptionEditor(setItems);
  useEffect(() => {
    if (openNew) openEditor();
  }, [openEditor, openNew]);
  useEffect(() => {
    let version = 0;
    let refreshing = false;
    async function load(showError = false) {
      const request = ++version;
      refreshing = true;
      try {
        const rows = await subscriptionsApi.getSubscriptions();
        if (request === version) {
          setItems(rows);
          setLoadError("");
        }
      } catch (error) {
        if (request === version && showError) setLoadError(error.message);
      } finally {
        if (request === version) {
          refreshing = false;
          setLoading(false);
        }
      }
    }
    const refresh = () => void load();
    void load(true);
    window.addEventListener("focus", refresh);
    window.addEventListener("routineslim:subscriptions", refresh);
    const timer = window.setInterval(() => {
      if (!document.hidden && !refreshing) refresh();
    }, 5000);
    return () => {
      version++;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("routineslim:subscriptions", refresh);
    };
  }, [attempt]);
  async function remove(id) {
    if (busy || !confirm("이 구독을 삭제할까요? 이 구독의 결제 내역도 통계에서 빠집니다.")) return;
    setBusy(true);
    setError("");
    try {
      await subscriptionsApi.deleteSubscription(id);
      setItems((rows) => rows.filter((x) => x.id !== id));
      window.dispatchEvent(new Event("routineslim:subscriptions"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const visible = items.filter(
    (x) =>
      (category === "전체" || x.category === category) &&
      (status === "전체" || x.status === status) &&
      x.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  if (sortBy[sort]) visible.sort(sortBy[sort]);
  const filtered = Boolean(search.trim()) || category !== "전체" || status !== "전체";
  function resetFilters() {
    setSearch("");
    setCategory("전체");
    setStatus("전체");
  }
  return (
    <section>
      <div className="heading dashboard-heading">
        <div>
          <h1>구독 관리</h1>
          <p>구독 서비스와 매달 반복되는 고정비를 한곳에서 관리하세요.</p>
        </div>
        <button className="primary" onClick={() => openEditor()}>
          ＋ 고정비 추가
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {loadError && (
        <div className="workspace-feedback" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="secondary small"
            onClick={() => {
              setLoadError("");
              setLoading(true);
              setAttempt((previous) => previous + 1);
            }}
          >
            다시 불러오기
          </button>
        </div>
      )}
      <section className="panel">
        <div className="panel-heading">
          <h2>
            등록된 구독 <span className="count-chip">{items.length}</span>
          </h2>
          <button
            className="secondary small"
            disabled={!visible.length}
            onClick={() =>
              exportCsv(
                "routineslim-subscriptions.csv",
                ["서비스", "카테고리", "금액", "주기", "결제일", "상태"],
                visible.map((x) => [
                  x.name,
                  x.category,
                  x.amount,
                  x.cycle,
                  x.billingAnchorDate || x.day,
                  x.status,
                ]),
              )
            }
          >
            CSV 내보내기
          </button>
        </div>
        <div className="table-toolbar">
          <input
            aria-label="구독 검색"
            placeholder="항목 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="구독 카테고리 필터"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {["전체", ...new Set(items.map((x) => x.category))].map((x) => (
              <option key={x} value={x}>
                {x === "전체" ? "모든 카테고리" : x}
              </option>
            ))}
          </select>
          <select
            aria-label="구독 상태 필터"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="전체">모든 상태</option>
            <option value="active">이용 중</option>
            <option value="review">절약 검토</option>
            {serverMode && (
              <>
                <option value="trial">무료체험</option>
                <option value="paused">일시정지</option>
                <option value="canceled">해지</option>
              </>
            )}
          </select>
          <select
            aria-label="구독 정렬"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="default">기본 순</option>
            <option value="name">이름순</option>
            <option value="amount">월 환산액 높은 순</option>
            {serverMode && <option value="next">다음 결제일 빠른 순</option>}
          </select>
          {filtered && (
            <button type="button" className="secondary small" onClick={resetFilters}>
              필터 초기화
            </button>
          )}
          <span>{visible.length}개 표시</span>
        </div>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>항목</th>
                <th>카테고리</th>
                <th>주기</th>
                <th>금액</th>
                <th>결제일</th>
                <th>상태</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((x) => (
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
                    <small className="amount-caption">
                      월 환산 {formatWon(Math.round(monthlyAmount(x)))}
                    </small>
                  </td>
                  <td>
                    {x.cycle === "monthly"
                      ? `${billingCycleLabel(x.cycle, x.cycleInterval)} ${x.day}일`
                      : x.billingAnchorDate || "기준일 없음"}
                  </td>
                  <td>
                    <span className={"status-pill " + x.status}>
                      {SUBSCRIPTION_STATUS_LABELS[x.status] || x.status}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      {onDetails && (
                        <button className="secondary small" onClick={() => onDetails(x.id)}>
                          상세
                        </button>
                      )}
                      {serverMode && (
                        <button
                          className="secondary small"
                          disabled={busy}
                          onClick={() => setChangingStatus(x)}
                        >
                          상태 변경
                        </button>
                      )}
                      <button
                        className="secondary small"
                        disabled={serverMode && x.status !== "active"}
                        title={
                          serverMode && x.status !== "active"
                            ? "상태를 이용 중으로 변경한 뒤 수정할 수 있습니다."
                            : undefined
                        }
                        onClick={() => openEditor(x)}
                      >
                        수정
                      </button>
                      <button className="danger small" disabled={busy} onClick={() => remove(x.id)}>
                        삭제
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading && <p role="status">구독 목록을 불러오는 중입니다.</p>}
        {!loading && !loadError && !visible.length && (
          <div className="designed-empty">
            <p>
              {items.length ? "검색 조건에 맞는 고정비가 없습니다." : "등록된 구독이 없습니다."}
            </p>
          </div>
        )}
      </section>
      {changingStatus && (
        <SubscriptionStatusForm
          subscription={changingStatus}
          onClose={() => setChangingStatus(null)}
          onSaved={(saved) => {
            setItems((rows) => rows.map((row) => (row.id === saved.id ? saved : row)));
            setChangingStatus(null);
          }}
        />
      )}
      {editorProps && <SubscriptionEditor {...editorProps} />}
    </section>
  );
}

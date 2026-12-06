import {
  readSubscriptionPlans,
  saveSubscriptionPlan,
} from "../../../shared/storage/subscriptionPlanStorage";
import { requireMemberId } from "../../../shared/api/server/memberSession";
import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../shared/api/apiClient";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import { Status } from "../../../shared/components/PagePrimitives";
import { formatWon } from "../../../shared/lib/format";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";

const actions = {
  CANCEL: "해지 예정",
  DOWNGRADE: "요금제 변경",
  PARTY: "파티로 분담",
  KEEP: "그대로 두기",
};

export default function SubscriptionCleanupList({ subscriptions, onCanceled }) {
  const resource = useApiResource("/cleanup", { live: true });
  const [id, setId] = useState("");
  const [action, setAction] = useState("CANCEL");
  const [amount, setAmount] = useState("");
  const [localRows, setLocalRows] = useState(null);
  const [localError, setLocalError] = useState("");
  const localMode = Boolean(resource.error && !resource.retryable);
  useEffect(() => {
    if (!localMode) return;
    try {
      setLocalRows(readSubscriptionPlans(requireMemberId(), "cleanup"));
    } catch (error) {
      setLocalError(error.message);
    }
  }, [localMode]);
  const rows = localMode ? (localRows ?? []) : (resource.data ?? []);
  const planById = new Map(rows.map((row) => [row.subscriptionId, row]));
  const totalBefore = subscriptions.reduce((sum, item) => sum + monthlyAmount(item), 0);
  const totalAfter = subscriptions.reduce(
    (sum, item) => sum + (planById.get(item.id)?.newMonthlyAmount ?? monthlyAmount(item)),
    0,
  );
  const canEdit = localMode ? localRows !== null : resource.data != null;
  const subscription = subscriptions.find((item) => item.id === id);
  const needsAmount = ["DOWNGRADE", "PARTY"].includes(action);
  const current = subscription ? Math.round(monthlyAmount(subscription)) : 0;

  function select(id) {
    const item = rows.find((row) => row.subscriptionId === id);
    setId(id);
    setAction(item?.action ?? "CANCEL");
    setAmount(item?.newMonthlyAmount ?? "");
  }

  async function save(event) {
    event.preventDefault();
    if (!subscription || !canEdit) return;
    const newMonthlyAmount = needsAmount ? Number(amount) : 0;
    if (
      needsAmount &&
      (amount === "" ||
        !Number.isSafeInteger(newMonthlyAmount) ||
        newMonthlyAmount < 0 ||
        newMonthlyAmount > current)
    )
      return;
    if (localMode) {
      updateLocal(
        id,
        action === "KEEP"
          ? null
          : {
              subscriptionName: subscription.name,
              action,
              monthlyAmount: current,
              newMonthlyAmount,
              nextBillingDate: subscription.nextBillingDate,
            },
      );
      return;
    }
    await resource.run(async () => {
      const body = {
        items: [
          {
            subscriptionId: id,
            action,
            ...(needsAmount ? { newMonthlyAmount } : {}),
          },
        ],
      };
      resource.setData(await apiRequest("/cleanup", { method: "POST", body }));
      select("");
    });
  }

  function updateLocal(subscriptionId, plan) {
    try {
      setLocalRows(saveSubscriptionPlan(requireMemberId(), "cleanup", subscriptionId, plan));
      setLocalError("");
      if (id === subscriptionId) select("");
    } catch (error) {
      setLocalError(error.message);
    }
  }

  async function remove(item) {
    if (localMode) {
      updateLocal(item.subscriptionId, null);
      return;
    }
    await resource.run(async () => {
      await apiRequest(`/cleanup/${item.subscriptionId}`, { method: "DELETE" });
      resource.setData(rows.filter((row) => row.subscriptionId !== item.subscriptionId));
      if (id === item.subscriptionId) select("");
    });
  }

  async function markCanceled(item) {
    if (!window.confirm("서비스에서 이미 해지했나요? 루틴슬림의 구독 상태를 해지로 기록합니다."))
      return;
    await resource.run(async () => {
      await apiRequest(`/api/v1/subscriptions/${item.subscriptionId}/status`, {
        method: "PATCH",
        body: { status: "CANCELED" },
      });
      resource.setData(rows.filter((row) => row.subscriptionId !== item.subscriptionId));
      if (id === item.subscriptionId) select("");
      onCanceled(item.subscriptionId);
      window.dispatchEvent(new Event("routineslim:subscriptions"));
    });
  }

  return (
    <section className="panel" aria-labelledby="cleanup-title">
      <h2 id="cleanup-title">구독 정리 목록</h2>
      <p className="muted">
        정리 계획을 저장하고 월 비용을 비교하세요. 실제 해지와 요금제 변경은 구독 서비스에서
        진행하세요.
      </p>
      {localMode ? (
        <p className="muted">정리 계획은 이 계정의 현재 브라우저에 저장됩니다.</p>
      ) : (
        <Status resource={resource} />
      )}
      {localError && (
        <p className="error" role="alert">
          {localError}
        </p>
      )}
      <form className="post-form" onSubmit={save}>
        <label>
          정리할 구독
          <select
            required
            value={id}
            onChange={(event) => select(event.target.value)}
            disabled={resource.busy}
          >
            <option value="">구독 선택</option>
            {subscriptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · 월 {formatWon(monthlyAmount(item))}
              </option>
            ))}
          </select>
        </label>
        <label>
          정리 방법
          <select
            value={action}
            onChange={(event) => setAction(event.target.value)}
            disabled={resource.busy}
          >
            {Object.entries(actions).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {needsAmount && (
          <label>
            정리 후 월 금액
            <input
              type="number"
              min="0"
              max={current}
              step="1"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={resource.busy}
            />
          </label>
        )}
        {subscription && (
          <p>
            현재 월 {formatWon(current)} → 월{" "}
            {formatWon(needsAmount ? Number(amount) : action === "KEEP" ? current : 0)}
          </p>
        )}
        <button
          className="primary"
          disabled={!canEdit || resource.busy || resource.loading || !subscription}
        >
          정리 계획 저장
        </button>
      </form>
      {canEdit && rows.length > 0 && (
        <p className="savings-result">
          정리 전후 월 고정비 {formatWon(totalBefore)} → {formatWon(totalAfter)}
        </p>
      )}
      {rows.map((item) => (
        <article className="feature-row" key={item.subscriptionId}>
          <div className="feature-grow">
            <strong>
              {item.subscriptionName} · {actions[item.action]}
            </strong>
            <p>
              월 {formatWon(item.monthlyAmount)} → {formatWon(item.newMonthlyAmount)}
            </p>
            {item.nextBillingDate && (
              <small>
                다음 결제 {item.nextBillingDate} {item.remindOn && `· 알림 예정 ${item.remindOn}`}
              </small>
            )}
          </div>
          <div className="table-actions">
            {!localMode && item.action === "CANCEL" && (
              <button
                className="primary"
                disabled={resource.busy}
                onClick={() => markCanceled(item)}
              >
                해지 완료
              </button>
            )}
            <button className="secondary" disabled={resource.busy} onClick={() => remove(item)}>
              목록에서 빼기
            </button>
          </div>
        </article>
      ))}
      {canEdit && !rows.length && <p className="muted">저장된 정리 계획이 없습니다.</p>}
    </section>
  );
}

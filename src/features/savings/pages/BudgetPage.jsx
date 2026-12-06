import { useApiResource } from "../../../shared/hooks/useApiResource";
import { Status } from "../../../shared/components/PagePrimitives";
import React, { useState } from "react";
import { useAccountSetting } from "../../account/hooks/useAccountSetting";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import { getApiConfig } from "../../../shared/api/apiConfig";
export default function BudgetPage({ user }) {
  const setting = useAccountSetting(user, "budget", "");
  const budget = setting.value,
    setBudget = setting.setValue;
  const expenseResource = useApiResource("/api/v1/expenses/summary", { live: true });
  const month = getTodayDate().slice(0, 7);
  const [year, monthNumber] = month.split("-");
  const paymentResource = useApiResource(`/api/v1/payments/summary?month=${month}`, { live: true });
  const serverMode = getApiConfig().mode === "server-dev";
  const calendar = useApiResource(
    serverMode ? `/api/v1/calendar/events?year=${year}&month=${Number(monthNumber)}` : null,
    { live: serverMode },
  );
  const expense = expenseResource.data;
  const actual = paymentResource.data?.actualPaid;
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const limit = setting.savedValue === "" ? null : Number(setting.savedValue);
  const spent = serverMode
    ? Array.isArray(calendar.data)
      ? calendar.data.reduce((sum, event) => sum + event.amount, 0)
      : null
    : expense?.monthlyTotal;
  async function save(e) {
    e.preventDefault();
    if (
      !setting.ready ||
      setting.saving ||
      (budget !== "" && (!Number.isSafeInteger(Number(budget)) || Number(budget) < 0))
    )
      return;
    try {
      await setting.save();
      setSaved(true);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <section>
      <div className="heading">
        <h1>월 지출 예산</h1>
        <p>이번 달 결제 내역과 남은 예정 결제를 월 예산과 비교합니다.</p>
      </div>
      {(error || setting.error) && (
        <p className="error" role="alert">
          {error || setting.error}
        </p>
      )}
      <div className="panel">
        <h2>나의 월 구독 예산</h2>
        <form className="budget-form" onSubmit={save}>
          <label>
            예산 금액 (원)
            <input
              aria-label="월 구독 예산"
              type="number"
              min="0"
              max="2147483647"
              step="1"
              value={budget}
              disabled={setting.saving}
              onChange={(e) => {
                setBudget(e.target.value);
                setSaved(false);
              }}
              placeholder="예: 100000"
            />
          </label>
          <button className="primary" disabled={!setting.ready || setting.saving}>
            예산 저장
          </button>
        </form>
        {saved && <p role="status">계정에 예산을 저장했습니다.</p>}
        <p className="muted">예산은 계정에 저장되어 다른 기기에서도 확인할 수 있습니다.</p>
      </div>
      <Status resource={expenseResource} />
      {serverMode && <Status resource={calendar} />}
      {(expense || spent != null) && (
        <div className="panel">
          <h2>이번 달 예산 현황</h2>
          <div className="stats budget-stats">
            <article className="stat">
              <span>월 예상 구독료</span>
              <strong>{expense ? formatWon(expense.monthlyTotal) : "—"}</strong>
            </article>
            <article className="stat">
              <span>이번 달 예상 결제 합계</span>
              <strong>{spent == null ? "—" : formatWon(spent)}</strong>
            </article>
            <article className="stat">
              <span>설정 예산</span>
              <strong>{limit == null ? "미설정" : formatWon(limit)}</strong>
            </article>
            <article className="stat">
              <span>남은 예산</span>
              <strong>
                {limit == null || spent == null ? "—" : formatWon(Math.max(0, limit - spent))}
              </strong>
            </article>
          </div>
          {limit != null && spent != null && (
            <>
              <progress
                className="budget-progress"
                max={Math.max(limit, 1)}
                value={Math.min(spent, Math.max(limit, 1))}
              />
              {spent > limit ? (
                <p className="error" role="alert">
                  예산을 {formatWon(spent - limit)} 초과했습니다. 불필요한 구독을 검토해 보세요.
                </p>
              ) : (
                <p className="muted">예산 내에서 구독을 관리하고 있습니다.</p>
              )}
            </>
          )}
        </div>
      )}
      <div className="panel">
        <h2>이번 달 청구 기록 합계</h2>
        {(!paymentResource.error || paymentResource.error !== calendar.error) && (
          <Status resource={paymentResource} />
        )}
        {actual != null && (
          <>
            <p>
              <strong>{formatWon(actual)}</strong>
            </p>
            <p className="muted">이번 달에 저장된 청구 기록의 합계입니다.</p>
          </>
        )}
        {limit != null && actual != null && actual > limit && (
          <p className="error" role="alert">
            청구 기록 합계가 예산을 {formatWon(actual - limit)} 초과했습니다.
          </p>
        )}
      </div>
    </section>
  );
}

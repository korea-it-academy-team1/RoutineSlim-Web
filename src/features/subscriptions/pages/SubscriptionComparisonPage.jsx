import React, { useEffect, useState } from "react";
import CategoryBadge from "../../../shared/components/CategoryBadge";
import { getApiConfig } from "../../../shared/api/apiConfig";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import { formatWon, dateText } from "../../../shared/lib/format";
import { exportCsv } from "../../../shared/lib/csvExport";
import { Status, Empty, Tabs } from "../../../shared/components/PagePrimitives";
import * as subscriptionsApi from "../api/subscriptionsApi";
import { planPrice, filterPlans, safeSourceUrl } from "../utils/planComparison";
import { billingCycleLabel } from "../utils/billingCycle";
import { SUBSCRIPTION_STATUS_LABELS } from "../utils/subscriptionStatus";
import ServiceBadge from "../components/ServiceBadge";
import "./subscriptionComparisonPage.css";

export default function SubscriptionComparisonPage() {
  const localMode = getApiConfig().mode === "server-dev";
  const resource = useApiResource(subscriptionsApi.getComparisonPlansPath());
  const [category, setCategory] = useState("전체");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("default");
  const [selected, setSelected] = useState([]);
  const [keep, setKeep] = useState(null);
  const [saved, setSaved] = useState(false);
  const [selectionReady, setSelectionReady] = useState(false);
  const [selectionError, setSelectionError] = useState("");
  const [selectionAttempt, setSelectionAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    subscriptionsApi
      .getComparisonSelection()
      .then((value) => {
        if (!active) return;
        setSelected(value.map((item) => item.id));
        setSelectionReady(true);
      })
      .catch((error) => {
        if (active) setSelectionError(error.message);
      });
    return () => {
      active = false;
    };
  }, [selectionAttempt]);

  const plans = resource.data ?? [];
  const categories = ["전체", ...new Set(plans.map((plan) => plan.category).filter(Boolean))];
  const visible = filterPlans(plans, category, query, sort);
  const choices = selected.flatMap((id) => {
    const plan = plans.find((item) => item.id === id);
    return plan ? [plan] : [];
  });
  const priced = choices.map((plan) => ({ plan, price: planPrice(plan) }));
  const hasComparison = choices.length > 1 && priced.every(({ price }) => price);
  const cheapest = hasComparison ? Math.min(...priced.map(({ price }) => price.monthly)) : null;
  const keeping = priced.find(({ plan }) => plan.id === keep);
  const totalMonthly = hasComparison
    ? priced.reduce((sum, { price }) => sum + price.monthly, 0)
    : null;
  const totalAnnual = hasComparison
    ? priced.reduce((sum, { price }) => sum + price.annual, 0)
    : null;
  const enabled = selectionReady && !resource.busy;
  const matchingPairs = categories.slice(1).flatMap((name) => {
    const candidates = filterPlans(plans, name, "", "price-asc").filter(planPrice);
    return candidates.length >= 2 ? [{ name, pair: [candidates[0].id, candidates.at(-1).id] }] : [];
  });

  function choose(ids) {
    setSelected(ids);
    setSaved(false);
    if (!ids.includes(keep)) setKeep(null);
  }

  function toggle(id) {
    const ids = choices.map((plan) => plan.id);
    choose(ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id].slice(0, 3));
  }

  async function save() {
    if (!enabled || resource.loading || resource.error) return;
    await resource.run(async () => {
      await subscriptionsApi.saveComparisonSelection(
        choices.map((plan) => plan.id),
        plans,
      );
      setSaved(true);
    });
  }

  function exportSelection() {
    try {
      exportCsv(
        "RoutineSlim-요금제-비교.csv",
        ["서비스", "요금제", "월 환산", "연 환산", "제공 조건", "출처"],
        priced.map(({ plan, price }) => [
          plan.service,
          plan.plan,
          price?.monthly ?? "",
          price?.annual ?? "",
          (plan.features || []).join(" · "),
          safeSourceUrl(plan.sourceUrl) || "",
        ]),
      );
    } catch {
      resource.setError("비교 파일을 내보내지 못했습니다.");
    }
  }

  return (
    <section className="feature-page subscription-comparison">
      <header className="comparison-intro">
        <div>
          <h1>구독 비교</h1>
          <p>
            {localMode
              ? "내 구독을 골라 결제 주기가 달라도 같은 월·연 기준으로 비용을 비교하세요."
              : "등록된 요금제의 비용과 제공 조건을 나란히 비교하세요."}
          </p>
        </div>
        <button
          type="button"
          className="primary"
          disabled={!enabled || resource.loading || Boolean(resource.error)}
          onClick={save}
        >
          선택 저장
        </button>
      </header>
      <Status resource={resource} />
      {selectionError && (
        <p className="error" role="alert">
          {selectionError}{" "}
          <button
            type="button"
            className="secondary small"
            onClick={() => {
              setSelectionError("");
              setSelectionAttempt((attempt) => attempt + 1);
            }}
          >
            선택 다시 불러오기
          </button>
        </p>
      )}
      {saved && (
        <p className="feature-note" role="status">
          {localMode
            ? "비교 선택을 이 브라우저에 저장했습니다."
            : "비교 선택을 계정에 저장했습니다."}
        </p>
      )}

      <section className="comparison-board" aria-label="비교 결과">
        <header className="comparison-board-header">
          <div>
            <h2>비교 결과</h2>
            <span aria-live="polite">{choices.length} / 3개 선택</span>
          </div>
          {choices.length > 0 && (
            <button
              type="button"
              className="secondary small"
              disabled={!enabled}
              onClick={() => choose([])}
            >
              비교 선택 초기화
            </button>
          )}
        </header>
        {!choices.length ? (
          <div className="comparison-start">
            <p>아래에서 구독을 2개 이상 고르면 월 비용 차이와 연간 비용을 볼 수 있습니다.</p>
            {matchingPairs.length > 0 && (
              <div className="comparison-quick" aria-label="같은 카테고리 빠른 비교">
                {matchingPairs.map(({ name, pair }) => (
                  <button
                    type="button"
                    className="secondary small"
                    key={name}
                    disabled={!enabled}
                    onClick={() => choose(pair)}
                  >
                    {name} 2개 비교
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="feature-table-wrap">
              <table className="feature-table comparison-table">
                <thead>
                  <tr>
                    <th scope="col">비교 항목</th>
                    {priced.map(({ plan }) => (
                      <th scope="col" key={plan.id}>
                        {plan.service}
                        {!plan.registeredSubscription && <small>{plan.plan}</small>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">월 환산</th>
                    {priced.map(({ plan, price }) => (
                      <td
                        className={price?.monthly === cheapest ? "comparison-cheapest" : ""}
                        key={plan.id}
                      >
                        {price ? formatWon(price.monthly) : "요금 정보 없음"}
                        {price?.monthly === cheapest && <small>선택 항목 중 최저</small>}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">연 환산</th>
                    {priced.map(({ plan, price }) => (
                      <td key={plan.id}>{price ? formatWon(price.annual) : "요금 정보 없음"}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">결제 조건</th>
                    {choices.map((plan) => (
                      <td key={plan.id}>{(plan.features ?? []).join(" · ") || "정보 없음"}</td>
                    ))}
                  </tr>
                  {hasComparison && localMode && (
                    <tr>
                      <th scope="row">비용 시뮬레이션</th>
                      {choices.map((plan) => (
                        <td key={plan.id}>
                          <button
                            type="button"
                            className="secondary small"
                            aria-pressed={keep === plan.id}
                            onClick={() => setKeep(keep === plan.id ? null : plan.id)}
                          >
                            이 구독만 유지
                          </button>
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {hasComparison && (
              <div className="comparison-insight" aria-live="polite">
                {keep != null && keeping?.price ? (
                  <>
                    <strong>{keeping.plan.service}만 유지한다고 가정하면</strong>
                    <p>
                      월 {formatWon(totalMonthly)} → {formatWon(keeping.price.monthly)} · 연{" "}
                      {formatWon(totalAnnual - keeping.price.annual)} 예상 차이
                    </p>
                  </>
                ) : (
                  <>
                    <strong>가장 높은 월 비용과 가장 낮은 월 비용의 차이</strong>
                    <p>
                      {formatWon(Math.max(...priced.map(({ price }) => price.monthly)) - cheapest)}{" "}
                      / 월
                    </p>
                  </>
                )}
              </div>
            )}
            {choices.length === 1 && (
              <p className="comparison-note">한 개를 더 선택하면 비용 차이를 확인할 수 있습니다.</p>
            )}
            {localMode && (
              <p className="comparison-note">
                현재 표시 요금 기준의 시뮬레이션입니다. 실제 해지, 환불 및 위약금은 반영하지
                않습니다.
              </p>
            )}
            <button
              type="button"
              className="secondary small comparison-export"
              onClick={exportSelection}
            >
              비교표 CSV 내보내기
            </button>
          </>
        )}
      </section>

      <section className="comparison-catalog" aria-label="구독 선택">
        <div className="comparison-filters">
          <label>
            요금제 검색
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="서비스·요금제·제공 조건"
            />
          </label>
          <label>
            정렬
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="default">기본 순</option>
              <option value="price-asc">월 환산 금액 낮은 순</option>
              <option value="price-desc">월 환산 금액 높은 순</option>
              <option value="name">이름 순</option>
            </select>
          </label>
        </div>
        {categories.length > 1 && (
          <Tabs
            values={categories.map((name) => [name, name])}
            value={category}
            onChange={setCategory}
          />
        )}
        {visible.length > 0 && (
          <div className="comparison-cards">
            {visible.map((plan) => {
              const active = choices.some(({ id }) => id === plan.id);
              const price = planPrice(plan);
              const source = safeSourceUrl(plan.sourceUrl);
              return (
                <article className="comparison-card" data-selected={active} key={plan.id}>
                  <div className="comparison-card-heading">
                    <ServiceBadge name={plan.service} />
                    <div>
                      <h2>{plan.registeredSubscription ? plan.service : plan.plan}</h2>
                      {!plan.registeredSubscription && <span>{plan.service}</span>}
                      <CategoryBadge category={plan.category} />
                    </div>
                  </div>
                  <div className="comparison-card-price">
                    <strong>{price ? formatWon(price.monthly) : "요금 정보 없음"}</strong>
                    {price && <span>월 환산</span>}
                  </div>
                  {price && (
                    <p>
                      {formatWon(plan.amount)} · {billingCycleLabel(plan.cycle, plan.cycleInterval)}
                    </p>
                  )}
                  {plan.registeredSubscription ? (
                    <p>
                      {plan.nextBillingDate
                        ? `다음 결제 ${dateText(plan.nextBillingDate)}`
                        : "다음 결제일 없음"}
                      {plan.status &&
                        ` · ${SUBSCRIPTION_STATUS_LABELS[plan.status] ?? plan.status}`}
                    </p>
                  ) : (
                    <>
                      <p>정보 수정일 {plan.updatedAt?.slice(0, 10) || "정보 없음"}</p>
                      {source && (
                        <a href={source} target="_blank" rel="noopener noreferrer">
                          제공 업체 출처 ↗
                        </a>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    className={active ? "primary" : "secondary"}
                    aria-pressed={active}
                    disabled={!enabled || (!active && choices.length >= 3)}
                    onClick={() => toggle(plan.id)}
                  >
                    {active ? "선택 해제" : "비교에 추가"}
                  </button>
                </article>
              );
            })}
          </div>
        )}
        {!visible.length && !resource.loading && !resource.error && (
          <Empty>
            {plans.length
              ? "검색 조건에 맞는 구독이 없습니다."
              : localMode
                ? "먼저 구독 관리에서 구독을 등록해주세요."
                : "등록된 요금제가 없습니다."}
          </Empty>
        )}
      </section>
    </section>
  );
}

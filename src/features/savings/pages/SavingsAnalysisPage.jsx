import CategoryBadge from "../../../shared/components/CategoryBadge";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import { Status } from "../../../shared/components/PagePrimitives";
import {
  isActiveSubscriptionStatus,
  isBillableStatus,
} from "../../../shared/lib/subscriptionRules";
import { useSubscriptionEditor } from "../../subscriptions/hooks/useSubscriptionEditor";
import SubscriptionCleanupList from "../components/SubscriptionCleanupList";
import { getApiConfig } from "../../../shared/api/apiConfig";
import * as subscriptionsApi from "../../subscriptions/api/subscriptionsApi";
import React, { useState } from "react";
import { formatWon } from "../../../shared/lib/format";
import SavingsScenario from "../components/SavingsScenario";
import ServiceBadge from "../../subscriptions/components/ServiceBadge";
import CategorySpendingChart from "../../../shared/components/charts/CategorySpendingChart";
import SubscriptionEditor from "../../subscriptions/components/SubscriptionEditor";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";
import { savingsAnalysis } from "../utils/savingsAnalysis";
import SavingsRecommendations from "../components/SavingsRecommendations";
import "./savingsAnalysisPage.css";

export default function SavingsAnalysisPage({ user }) {
  const server = getApiConfig().mode === "server-dev";
  const resource = useApiResource("/api/v1/subscriptions", { live: true });
  const subs = Array.isArray(resource.data) ? resource.data : [];
  const setSubs = (edit) => resource.setData((rows) => edit(Array.isArray(rows) ? rows : []));
  const [filter, setFilter] = useState("전체 추천");
  const { openEditor, editorProps } = useSubscriptionEditor(setSubs);
  const localReview = subs.some((subscription) => subscription.reviewStoredLocally);
  const usageFailed = subs.some(
    (subscription) => subscription.usageAvailable === false && !subscription.reviewStoredLocally,
  );
  const payingSubscriptions = subs.filter((s) => isActiveSubscriptionStatus(s.status));
  const analysis = savingsAnalysis(payingSubscriptions),
    visible = payingSubscriptions.filter(
      (x) =>
        filter === "전체 추천" ||
        (filter === "절약 검토" && x.status === "review") ||
        (filter === "중복 카테고리" && analysis.duplicateIds.has(x.id)) ||
        (filter === "이용 중" && x.status === "active"),
    );
  const recommendations = payingSubscriptions
    .filter((item) => item.status === "review" || analysis.duplicateIds.has(item.id))
    .sort(
      (a, b) =>
        Number(b.status === "review") - Number(a.status === "review") ||
        monthlyAmount(b) - monthlyAmount(a),
    )
    .slice(0, 3);
  function toggle(subscription) {
    void resource.run(async () => {
      const updated = await subscriptionsApi.toggleSubscriptionReview(subscription);
      setSubs((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
      window.dispatchEvent(new Event("routineslim:subscriptions"));
    });
  }
  const max = Math.max(1, analysis.total),
    percent = analysis.total ? Math.round((analysis.saved / analysis.total) * 100) : 0;
  return (
    <section className="savings-analysis">
      <header className="savings-analysis-hero">
        <div>
          <h1>맞춤 절약 분석</h1>
          <p>매달 쓰는 비용을 확인하고, 계속 유지할 구독을 선택하세요.</p>
        </div>
        <button type="button" className="secondary" onClick={() => openEditor()}>
          ＋ 고정비 추가
        </button>
      </header>
      {server && !localReview && !usageFailed && (
        <p className="muted">
          절약 검토 표시는 사용량이 ‘드물게’ 또는 ‘사용 안 함’인 구독입니다. 검토 해제 시 ‘자주
          사용’으로 저장합니다.
        </p>
      )}
      {localReview && (
        <p className="muted">절약 검토 표시는 이 계정의 현재 브라우저에 저장됩니다.</p>
      )}
      {usageFailed && (
        <p role="alert" className="error">
          사용량 정보를 불러오지 못했습니다. 구독은 표시하지만 절약 검토 표시는 확인할 수 없습니다.
        </p>
      )}
      <Status resource={resource} />
      <div className="stats savings-analysis-stats">
        <article className="stat">
          <span>월 최대 절감 후보 금액</span>
          <strong>{usageFailed ? "—" : formatWon(Math.round(analysis.saved))}</strong>
          <small>검토 구독을 해지한다고 가정한 금액</small>
        </article>
        <article className="stat">
          <span>분석한 구독 서비스</span>
          <strong>{payingSubscriptions.length}개</strong>
          <small>이용 중이거나 절약 검토 중인 구독</small>
        </article>
        <article className="stat">
          <span>절약 검토 항목</span>
          <strong>{usageFailed ? "—" : `${analysis.reviewCount}개`}</strong>
          <small>
            {usageFailed
              ? "사용량 조회 실패"
              : `연간 최대 ${formatWon(Math.round(analysis.saved * 12))}`}
          </small>
        </article>
      </div>
      {!resource.loading && !resource.error && (
        <SavingsRecommendations
          candidates={recommendations}
          user={user}
          canAsk={server && Boolean(user)}
          usageFailed={usageFailed}
        />
      )}
      <div className="savings-workspace">
        <div>
          <div className="panel savings-tabs">
            {["전체 추천", "절약 검토", "중복 카테고리", "이용 중"].map((x) => (
              <button
                key={x}
                className={filter === x ? "selected" : ""}
                aria-pressed={filter === x}
                onClick={() => setFilter(x)}
              >
                {x}
              </button>
            ))}
          </div>
          <section className="panel savings-candidates" aria-label="구독 검토 목록">
            {visible.map((x) => (
              <article className="saving-candidate" key={x.id}>
                <ServiceBadge name={x.name} />
                <div className="candidate-info">
                  <h2>
                    {x.name} <CategoryBadge category={x.category} />{" "}
                    {analysis.duplicateIds.has(x.id) && <small>중복 카테고리</small>}
                  </h2>
                  <p>
                    {analysis.duplicateIds.has(x.id)
                      ? "같은 카테고리 구독이 여러 개 있습니다. 실제 중복 여부를 확인해 보세요."
                      : "사용 빈도와 실제 결제 조건을 확인해 보세요."}
                  </p>
                </div>
                <div className="candidate-price">
                  <small>월 환산 요금</small>
                  <strong>{formatWon(Math.round(monthlyAmount(x)))}</strong>
                  <b>{x.status === "review" ? "검토 중" : "검토 가능"}</b>
                </div>
                <div className="candidate-actions">
                  <button
                    className={x.status === "review" ? "secondary" : "primary"}
                    disabled={resource.busy}
                    onClick={() => toggle(x)}
                  >
                    {x.status === "review" ? "검토 해제" : "절약 검토"}
                  </button>
                  <button
                    className="secondary"
                    disabled={resource.busy}
                    onClick={() => openEditor(x)}
                  >
                    요금 정보 수정
                  </button>
                </div>
              </article>
            ))}
            {!visible.length && (
              <div className="designed-empty">
                <p>해당 조건에 맞는 구독이 없습니다.</p>
              </div>
            )}
          </section>
          <p className="muted">
            같은 카테고리라는 사실만으로 불필요한 구독이라고 판단하지 않습니다. 실제 해지와 결제
            중단은 제공 업체에서 진행해주세요.
          </p>
        </div>
        <aside>
          <section className="panel">
            <h2>구독 지출 분석</h2>
            <CategorySpendingChart entries={analysis.categories} />
          </section>
          <section className="panel">
            <h2>절감 효과 시뮬레이션</h2>
            <div
              className="savings-simulation"
              role="img"
              aria-label={`현재 월 지출 ${formatWon(Math.round(analysis.total))}, 검토 항목 제외 시 ${formatWon(Math.round(analysis.remaining))}`}
            >
              <div>
                <div className="simulation-track">
                  <i style={{ height: (analysis.total / max) * 100 + "%" }} />
                </div>
                <b>{formatWon(Math.round(analysis.total))}</b>
                <small>현재 월 지출</small>
              </div>
              <div>
                <div className="simulation-track">
                  <i className="after" style={{ height: (analysis.remaining / max) * 100 + "%" }} />
                </div>
                <b>{formatWon(Math.round(analysis.remaining))}</b>
                <small>검토 항목 제외 시</small>
              </div>
            </div>
            <p className="savings-result">
              월 최대 {formatWon(Math.round(analysis.saved))} 절감 후보 ({percent}%)
            </p>
            <p className="muted">예상 금액이며 실제 절약 실적은 아닙니다.</p>
          </section>
        </aside>
      </div>
      <SavingsScenario
        subscriptions={payingSubscriptions}
        recommendedIds={recommendations.map((item) => item.id)}
      />
      {server && (
        <SubscriptionCleanupList
          subscriptions={subs.filter((s) => isBillableStatus(s.status))}
          onCanceled={(id) => setSubs((rows) => rows.filter((row) => row.id !== id))}
        />
      )}
      {editorProps && <SubscriptionEditor {...editorProps} />}
    </section>
  );
}

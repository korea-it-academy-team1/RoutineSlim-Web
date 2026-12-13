import React from "react";
import { formatWon } from "../../../shared/lib/format";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";
import { isActiveSubscriptionStatus } from "../../../shared/lib/subscriptionRules";
import "./draggableSavingsCard.css";

export default function DashboardSavingsCard({ subscriptions, navigate }) {
  const active = (subscriptions ?? []).filter((item) => isActiveSubscriptionStatus(item.status));
  const largest = active.reduce(
    (highest, item) => (!highest || monthlyAmount(item) > monthlyAmount(highest) ? item : highest),
    null,
  );
  const reviewCount = active.some(
    (item) => item.usageAvailable === false && !item.reviewStoredLocally,
  )
    ? null
    : active.filter((item) => item.status === "review").length;

  return (
    <section className="dashboard-savings-card" aria-label="절약 한눈에">
      <h2>절약 한눈에</h2>
      {largest ? (
        <>
          <p>월 환산 비용이 가장 큰 구독</p>
          <strong>{largest.name}</strong>
          <b>
            {formatWon(monthlyAmount(largest))}
            <small> / 월</small>
          </b>
          <p>
            {reviewCount === null
              ? "절약 검토 상태를 확인할 수 없습니다."
              : `절약 검토 중 ${reviewCount}개`}
          </p>
        </>
      ) : (
        <p>
          {subscriptions
            ? "이용 중인 구독을 등록하면 비용을 확인할 수 있어요."
            : "구독 정보를 불러오지 못했습니다."}
        </p>
      )}
      <footer>
        <button type="button" className="text-action" onClick={() => navigate("savings")}>
          절약 분석 보기 →
        </button>
      </footer>
    </section>
  );
}

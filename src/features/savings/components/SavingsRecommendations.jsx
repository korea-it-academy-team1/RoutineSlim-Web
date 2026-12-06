import React, { useRef, useState } from "react";
import { formatWon } from "../../../shared/lib/format";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";
import { Modal } from "../../../shared/components/PagePrimitives";
import { askChatbot } from "../../support/api/supportApi";
import SupportChat from "../../support/components/SupportChat";

export default function SavingsRecommendations({ candidates, user, canAsk, usageFailed }) {
  const [guide, setGuide] = useState("");
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [inquiry, setInquiry] = useState(false);
  const pending = useRef(false);

  async function askGuide() {
    if (pending.current) return;
    pending.current = true;
    setAsking(true);
    setGuide("");
    setError("");
    const situation =
      usageFailed || !candidates.length
        ? "구독별 사용 빈도 확인을 시작하려고 합니다."
        : candidates.some(({ status }) => status === "review")
          ? "사용량 점검에서 적게 사용하는 구독을 찾았습니다."
          : "같은 종류의 구독이 여러 개여서 사용 빈도와 용도를 확인하려고 합니다.";
    try {
      const result = await askChatbot(
        "RoutineSlim 앱의 맞춤 절감 솔루션을 쓰려고 합니다. " +
          situation +
          " 앱에서 사용량 점검과 정리 목록을 어떤 순서로 활용할지 알려주세요.",
      );
      const content = result?.choices?.[0]?.message?.content?.trim();
      if (!content || content === "잘못된 질문입니다.") {
        setError(
          "AI 안내를 받지 못했습니다. 아래 추천 후보와 시뮬레이터는 계속 이용할 수 있습니다.",
        );
      } else {
        setGuide(content);
      }
    } catch (err) {
      setError(err.message || "AI 안내를 불러오지 못했습니다.");
    } finally {
      pending.current = false;
      setAsking(false);
    }
  }

  return (
    <section className="savings-recommendations" aria-labelledby="savings-recommendations-heading">
      <header>
        <div>
          <h2 id="savings-recommendations-heading">이 구독부터 확인해보세요</h2>
          <p>
            사용량이 낮은 항목을 먼저, 같은 분류가 여러 개면 월 비용이 높은 항목부터 표시합니다.
          </p>
        </div>
        {canAsk && (
          <button type="button" className="secondary" onClick={askGuide} disabled={asking}>
            {asking ? "AI 안내를 작성 중…" : "AI에게 검토 순서 묻기"}
          </button>
        )}
      </header>
      {candidates.length > 0 ? (
        <ol>
          {candidates.map((item) => (
            <li key={item.id}>
              <strong>{item.name}</strong>
              <span>
                {item.status === "review"
                  ? "낮은 사용량으로 검토 중"
                  : "같은 분류의 다른 구독과 비교"}
              </span>
              <b>월 {formatWon(monthlyAmount(item))}</b>
            </li>
          ))}
        </ol>
      ) : (
        <p className="savings-recommendations-empty">
          지금 확인된 후보가 없습니다. 사용량 점검부터 시작해보세요.
        </p>
      )}
      {canAsk && (
        <div className="savings-ai-footer">
          <p>AI 검토 순서 안내에는 구독명과 결제 금액을 보내지 않습니다.</p>
          <button type="button" className="secondary small" onClick={() => setInquiry(true)}>
            AI 문의 열기
          </button>
        </div>
      )}
      {guide && (
        <div className="savings-ai-guide" role="status">
          <h3>AI 사용법 안내</h3>
          <p>{guide}</p>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {inquiry && (
        <Modal title="절약 분석 AI 문의" onClose={() => setInquiry(false)}>
          <SupportChat key={user} user={user} />
        </Modal>
      )}
    </section>
  );
}

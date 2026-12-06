import React, { useLayoutEffect, useRef, useState } from "react";
import { formatWon } from "../../../shared/lib/format";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";
import { isActiveSubscriptionStatus } from "../../../shared/lib/subscriptionRules";
import "./draggableSavingsCard.css";

const origin = { x: 0, y: 0 };
const moves = {
  ArrowLeft: [-20, 0],
  ArrowRight: [20, 0],
  ArrowUp: [0, -20],
  ArrowDown: [0, 20],
};

function readPosition(key) {
  try {
    const point = JSON.parse(localStorage.getItem(key));
    if (Number.isFinite(point?.x) && Number.isFinite(point?.y)) return point;
  } catch {
    // Browser storage can be disabled.
  }
  return origin;
}

export default function DraggableSavingsCard({ user, subscriptions, navigate }) {
  const storageKey = `routineslim.dashboard.savings-card.${user}`;
  const anchor = useRef(null);
  const drag = useRef(null);
  const [position, setPosition] = useState(() => readPosition(storageKey));
  const positionRef = useRef(position);
  const [dragging, setDragging] = useState(false);

  function move(point, visibleOnly = false) {
    const slot = anchor.current?.getBoundingClientRect();
    const workspace = anchor.current?.closest(".workspace-body")?.getBoundingClientRect();
    if (!slot || !workspace) return;
    const left = visibleOnly ? Math.max(workspace.left, 0) : workspace.left;
    const top = visibleOnly ? Math.max(workspace.top, 0) : workspace.top;
    const right = visibleOnly ? Math.min(workspace.right, window.innerWidth) : workspace.right;
    const bottom = visibleOnly ? Math.min(workspace.bottom, window.innerHeight) : workspace.bottom;
    const clamp = (value, min, max) =>
      Math.round(Math.min(Math.max(value, min), Math.max(min, max)));
    const next = {
      x: clamp(point.x, left - slot.left, right - slot.right),
      y: clamp(point.y, top - slot.top, bottom - slot.bottom),
    };
    positionRef.current = next;
    setPosition(next);
  }

  useLayoutEffect(() => {
    function fit() {
      if (window.innerWidth > 1000) move(positionRef.current);
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [subscriptions?.length]);

  function savePosition() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(positionRef.current));
    } catch {
      // The card can still be moved in the current session.
    }
  }

  function beginDrag(event) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id: event.pointerId,
      x: event.clientX - positionRef.current.x,
      y: event.clientY - positionRef.current.y,
    };
    setDragging(true);
  }

  function followPointer(event) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    move({ x: event.clientX - start.x, y: event.clientY - start.y }, true);
  }

  function endDrag(event) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    savePosition();
  }

  function reset() {
    positionRef.current = origin;
    setPosition(origin);
    savePosition();
  }

  function moveByKey(event) {
    if (event.key === "Home") {
      event.preventDefault();
      reset();
      return;
    }
    const direction = moves[event.key];
    if (!direction) return;
    event.preventDefault();
    move(
      { x: positionRef.current.x + direction[0], y: positionRef.current.y + direction[1] },
      true,
    );
    savePosition();
  }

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
    <div className="dashboard-savings-slot" ref={anchor}>
      <section
        className="dashboard-savings-card"
        aria-label="절약 한눈에"
        data-dragging={dragging}
        style={{ "--card-x": `${position.x}px`, "--card-y": `${position.y}px` }}
      >
        <header>
          <h2>절약 한눈에</h2>
          <button
            type="button"
            className="dashboard-savings-grip"
            aria-label="카드 이동"
            title="드래그 또는 방향키로 이동 · Home으로 원위치"
            onPointerDown={beginDrag}
            onPointerMove={followPointer}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onKeyDown={moveByKey}
          >
            <span aria-hidden="true">⠿</span>
          </button>
        </header>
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
          {(position.x !== 0 || position.y !== 0) && (
            <button type="button" className="text-action dashboard-savings-reset" onClick={reset}>
              원위치
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}

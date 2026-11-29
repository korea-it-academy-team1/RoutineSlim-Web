import { calendarSpendingStatus, summarizeCalendarSpending } from "../utils/calendarSpending";
import { exportCalendar } from "../utils/calendarExport";
import * as paymentsApi from "../api/paymentsApi";
import React, { useEffect, useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
const statusLabels = {
  recorded: "청구 기록",
  overdue: "결제일 경과 · 청구 기록 없음",
  upcoming: "예정",
};

export default function PaymentCalendarPage() {
  const [month, setMonth] = useState(getTodayDate().slice(0, 7)),
    [result, setResult] = useState(null),
    [selected, setSelected] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [exportError, setExportError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setExportError("");
    setError("");
    setSelected(null);
    const [year, m] = month.split("-");
    paymentsApi
      .getCalendarEvents(year, m)
      .then((value) => {
        if (active) {
          setResult({ month, events: value });
          setError("");
        }
      })
      .catch((e) => {
        if (active) {
          setResult(null);
          setError(e.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);
  const loaded = result?.month === month && Array.isArray(result.events);
  const events = loaded ? result.events : [];
  const [year, m] = month.split("-").map(Number),
    offset = new Date(year, m - 1, 1).getDay(),
    days = new Date(year, m, 0).getDate(),
    shown = selected ? events.filter((x) => x.date === selected) : events;
  const today = getTodayDate();
  const totals = summarizeCalendarSpending(events, month, today);
  const monthlyTotal = totals.recorded + totals.upcoming;
  function shift(amount) {
    const date = new Date(year, m - 1 + amount, 1);
    setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
  }
  return (
    <section>
      <div className="heading">
        <h1>결제 캘린더</h1>
        <p>
          지난달까지는 저장된 청구 기록, 이번 달은 청구 기록과 남은 결제 예정일, 다음 달부터는 결제
          예정일을 표시합니다.
        </p>
      </div>
      <div className="stats budget-stats">
        <article className="stat">
          <span>결제 일정</span>
          <strong>{loaded ? `${events.length}건` : "—"}</strong>
        </article>
        <article className="stat">
          <span>결제일</span>
          <strong>{loaded ? `${new Set(events.map((x) => x.date)).size}일` : "—"}</strong>
        </article>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2>
            {year}년 {m}월
          </h2>
          <div className="table-actions">
            <button
              className="secondary small"
              disabled={loading || Boolean(error) || !events.length}
              onClick={() => {
                try {
                  exportCalendar(events, month);
                  setExportError("");
                } catch (e) {
                  setExportError(e.message || "캘린더 파일을 내보내지 못했습니다.");
                }
              }}
            >
              캘린더 파일 내보내기 (.ics)
            </button>
            <button className="secondary small" aria-label="이전 달" onClick={() => shift(-1)}>
              ‹
            </button>
            <input
              aria-label="조회 월"
              type="month"
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value);
              }}
            />
            <button className="secondary small" aria-label="다음 달" onClick={() => shift(1)}>
              ›
            </button>
          </div>
        </div>
        {exportError && (
          <p role="alert" className="error">
            {exportError}
          </p>
        )}
        <p className="muted">
          선택한 달 전체를 종일 일정으로 내보냅니다. Google·Apple·Outlook 캘린더에서 파일을 가져올
          수 있으며 이후 변경은 자동 동기화되지 않습니다.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="month-calendar">
          {["일", "월", "화", "수", "목", "금", "토"].map((x) => (
            <b className="weekday" key={x}>
              {x}
            </b>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <div className="calendar-blank" key={"blank" + i} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day = i + 1,
              date = `${month}-${String(day).padStart(2, "0")}`,
              items = events.filter((x) => x.date === date);
            return (
              <button
                key={date}
                className={
                  "calendar-day " +
                  (date === getTodayDate() ? "today " : "") +
                  (date === selected ? "selected" : "")
                }
                aria-label={`${m}월 ${day}일 결제 ${items.length}건`}
                aria-pressed={selected === date}
                onClick={() => setSelected(selected === date ? null : date)}
              >
                <span>{day}</span>
                {items.slice(0, 2).map((x, k) => (
                  <small key={k}>{x.name}</small>
                ))}
                {items.length > 2 && <small>+{items.length - 2}개</small>}
              </button>
            );
          })}
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>{selected ? selected + " 결제 일정" : "결제 목록"}</h2>
          {selected && (
            <button className="text-action" onClick={() => setSelected(null)}>
              전체 일정
            </button>
          )}
        </div>
        {loading ? (
          <p>불러오는 중...</p>
        ) : error ? null : shown.length ? (
          shown.map((x, i) => (
            <div className="item" key={`${x.subscriptionId}-${x.date}-${i}`}>
              <div>
                <b>{x.name}</b>
                <p className="muted">
                  {x.date} · {x.category} · {statusLabels[calendarSpendingStatus(x, today)]}
                </p>
              </div>
              <strong>{formatWon(x.amount)}</strong>
            </div>
          ))
        ) : (
          <p className="muted">선택한 {selected ? "날짜" : "달"}의 결제 항목이 없습니다.</p>
        )}
      </section>
      <section
        className="panel calendar-spending-summary"
        aria-labelledby="calendar-spending-title"
      >
        <div className="panel-heading">
          <h2 id="calendar-spending-title">{m}월 총지출 예상액</h2>
          <strong>{loaded ? formatWon(monthlyTotal) : "—"}</strong>
        </div>
        <div className="calendar-spending-track" aria-hidden="true">
          {monthlyTotal > 0 && (
            <span style={{ width: `${(totals.recorded / monthlyTotal) * 100}%` }} />
          )}
        </div>
        <dl className="calendar-spending-values">
          <div>
            <dt>저장된 청구액</dt>
            <dd>{loaded ? formatWon(totals.recorded) : "—"}</dd>
          </div>
          <div>
            <dt>미지출 예정액 · 내일부터</dt>
            <dd>{loaded ? formatWon(totals.upcoming) : "—"}</dd>
          </div>
        </dl>
        {loaded && totals.overdue > 0 && (
          <p className="muted">
            오늘까지 청구 기록이 없는 {formatWon(totals.overdue)}은 예상액과 별도로 표시합니다.
          </p>
        )}
      </section>
    </section>
  );
}

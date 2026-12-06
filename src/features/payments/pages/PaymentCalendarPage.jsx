import { getHolidayPreset } from "@hyunbinseo/holidays-kr";
import { categoryColor } from "../../../shared/lib/spendingCategories";
import CategoryBadge from "../../../shared/components/CategoryBadge";
import { calendarSpendingStatus, summarizeCalendarSpending } from "../utils/calendarSpending";
import { exportCalendar } from "../utils/calendarExport";
import { getCalendarEventsPath } from "../api/paymentsApi";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useEffect, useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import "./paymentCalendarPage.css";

const commemorativeDays = {
  "05-08": "어버이날",
  "05-15": "스승의 날",
  "07-17": "제헌절",
  "10-01": "국군의 날",
};
const publicHolidayLabels = { "1월 1일": "신정", 기독탄신일: "성탄절", "3ㆍ1절": "삼일절" };

const statusLabels = {
  recorded: "청구 기록",
  overdue: "결제일 경과 · 청구 기록 없음",
  upcoming: "예정",
};

export default function PaymentCalendarPage() {
  const [month, setMonth] = useState(getTodayDate().slice(0, 7)),
    [selected, setSelected] = useState(null),
    [exportError, setExportError] = useState("");
  const [year, m] = month.split("-").map(Number);
  const [calendarData, setCalendarData] = useState(null);
  useEffect(() => {
    let active = true;
    getHolidayPreset(String(year)).then(
      (days) => {
        if (active) setCalendarData({ year, days });
      },
      () => {
        if (active) setCalendarData({ year, days: null });
      },
    );
    return () => {
      active = false;
    };
  }, [year]);
  const holidayData = calendarData?.year === year ? calendarData.days : undefined;

  const { data, error, loading, reload } = useApiResource(getCalendarEventsPath(year, m), {
    live: true,
  });
  useEffect(() => {
    setSelected(null);
    setExportError("");
  }, [month]);
  const loaded = Array.isArray(data);
  const events = loaded ? data : [];
  const offset = new Date(year, m - 1, 1).getDay(),
    days = new Date(year, m, 0).getDate(),
    shown = selected ? events.filter((x) => x.date === selected) : events;
  const today = getTodayDate();
  const totals = summarizeCalendarSpending(events, month, today);
  const monthlyTotal = totals.recorded + totals.upcoming + totals.overdue;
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
          <>
            <p className="error" role="alert">
              {error}
            </p>
            <button
              type="button"
              className="secondary small"
              onClick={() => reload().catch(() => {})}
            >
              다시 불러오기
            </button>
          </>
        )}
        <div className="month-calendar">
          {["일", "월", "화", "수", "목", "금", "토"].map((x, index) => (
            <b
              className={`weekday${index === 0 || index === 6 ? " calendar-weekend" : ""}`}
              key={x}
            >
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
            const rawHolidays = holidayData?.[date] ?? [];
            const holidays = rawHolidays.map((name) => publicHolidayLabels[name] ?? name);
            const observance = commemorativeDays[date.slice(5)];
            const labels =
              observance && !holidays.includes(observance) ? [...holidays, observance] : holidays;
            const weekday = (offset + i) % 7;
            const redDay = weekday === 0 || weekday === 6 || holidays.length > 0;
            return (
              <button
                type="button"
                key={date}
                className={
                  "calendar-day " +
                  (date === today ? "today " : "") +
                  (date === selected ? "selected " : "") +
                  (redDay ? "calendar-red-day" : "")
                }
                aria-label={`${m}월 ${day}일 결제 ${items.length}건${labels.length ? ` · ${labels.join(", ")}` : ""}`}
                aria-pressed={selected === date}
                onClick={() => setSelected(selected === date ? null : date)}
              >
                <span className="calendar-date-number">{day}</span>
                {labels.length > 0 && (
                  <span
                    className={`calendar-day-label${holidays.length ? " calendar-public-holiday" : ""}`}
                  >
                    {labels.join(" · ")}
                  </span>
                )}
                {items.slice(0, 2).map((x, k) => (
                  <small
                    key={k}
                    style={{ borderInlineStart: `2px solid ${categoryColor(x.category)}` }}
                  >
                    {x.name}
                  </small>
                ))}
                {items.length > 2 && <small>+{items.length - 2}개</small>}
              </button>
            );
          })}
        </div>
        {holidayData === null && (
          <p className="muted" role="status">
            이 연도의 공휴일 자료를 이용할 수 없습니다.
          </p>
        )}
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
                  {x.date} · <CategoryBadge category={x.category} /> ·{" "}
                  {statusLabels[calendarSpendingStatus(x, today)]}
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
            오늘까지 청구 기록이 없는 {formatWon(totals.overdue)}도 총지출 예상액에 포함됩니다.
          </p>
        )}
      </section>
    </section>
  );
}

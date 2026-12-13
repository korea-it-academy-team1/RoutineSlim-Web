import React, { useEffect, useRef, useState } from "react";
import CategoryBadge from "../../../shared/components/CategoryBadge";
import { Status, Tabs } from "../../../shared/components/PagePrimitives";
import { getCalendarEventsPath } from "../api/paymentsApi";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import { categoryColor } from "../../../shared/lib/spendingCategories";
import { shiftMonth } from "../../../shared/lib/billingCalendar";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import { loadKoreanHolidays } from "../utils/koreanHolidays";
import { calendarSpendingStatus, summarizeCalendarSpending } from "../utils/calendarSpending";
import { exportCalendar } from "../utils/calendarExport";
import "./paymentCalendarPage.css";

const commemorativeDays = {
  "05-08": "어버이날",
  "05-15": "스승의 날",
  "07-17": "제헌절",
  "10-01": "국군의 날",
};
const publicHolidayLabels = {
  "1월 1일": "신정",
  새해: "신정",
  기독탄신일: "성탄절",
  크리스마스: "성탄절",
  "3ㆍ1절": "삼일절",
  "3·1절": "삼일절",
};
const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
const filters = [
  ["all", "전체"],
  ["recorded", "청구 기록"],
  ["upcoming", "결제 예정"],
  ["overdue", "미확인"],
];
const holidayNotices = {
  "built-in": "온라인 공휴일 자료를 불러오지 못해 내장 자료를 표시합니다.",
  preliminary: "잠정 공휴일 일정입니다. 임시·대체공휴일이 빠져 있을 수 있습니다.",
  unavailable: "이 연도의 공휴일 자료가 없어 주말과 기념일을 표시합니다.",
};
const statusLabels = {
  recorded: "청구 기록",
  overdue: "결제일 경과 · 청구 기록 없음",
  upcoming: "예정",
};
const minMonth = "1900-01";
const maxMonth = "2200-12";

function getHolidayLabels(date, holidayData) {
  const holidays = (holidayData?.days[date] ?? []).map((name) => publicHolidayLabels[name] ?? name);
  const observance = commemorativeDays[date.slice(5)];
  return {
    isHoliday: holidays.length > 0,
    names: [...new Set([...holidays, ...(observance ? [observance] : [])])],
  };
}

export default function PaymentCalendarPage({ initialDate } = {}) {
  const today = getTodayDate();
  const requestedMonth = initialDate?.slice(0, 7);
  const validMonth =
    /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth ?? "") &&
    requestedMonth >= minMonth &&
    requestedMonth <= maxMonth;
  const day =
    validMonth && /^\d{4}-\d{2}-(0[1-9]|[12]\d|3[01])$/.test(initialDate)
      ? new Date(initialDate + "T00:00:00Z")
      : null;
  const startDate =
    day && Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === initialDate
      ? initialDate
      : null;
  const [month, setMonth] = useState(validMonth ? requestedMonth : today.slice(0, 7));
  const [selected, setSelected] = useState(startDate);
  const [filter, setFilter] = useState("all");
  const [exportError, setExportError] = useState("");
  const [year, m] = month.split("-").map(Number);
  const [calendarData, setCalendarData] = useState(null);
  const dayDetails = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    async function refreshHolidays() {
      if (loading) return;
      loading = true;
      try {
        const result = await loadKoreanHolidays(year, controller.signal);
        if (controller.signal.aborted) return;
        setCalendarData((previous) => {
          const shouldKeepPrevious =
            previous?.year === year &&
            ((previous.source === "published" && result.source !== "published") ||
              (previous.source === "preliminary" && result.source === "unavailable"));
          return shouldKeepPrevious ? previous : { year, ...result };
        });
      } catch {
        // Switching years cancels the previous holiday request.
      } finally {
        loading = false;
      }
    }
    void refreshHolidays();
    window.addEventListener("focus", refreshHolidays);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refreshHolidays);
    };
  }, [year]);

  const holidayData = calendarData?.year === year ? calendarData : null;
  const holidayNotice = holidayData && holidayNotices[holidayData.source];
  const resource = useApiResource(getCalendarEventsPath(year, m), { live: true });
  const loaded = Array.isArray(resource.data);
  const events = loaded ? resource.data : [];
  const offset = new Date(Date.UTC(year, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const totals = summarizeCalendarSpending(events, month, today);
  const monthlyTotal = totals.recorded + totals.upcoming + totals.overdue;
  const rows = events.map((event) => ({ ...event, status: calendarSpendingStatus(event, today) }));
  const visible = (filter === "all" ? rows : rows.filter((event) => event.status === filter)).sort(
    (left, right) => left.date.localeCompare(right.date),
  );
  const byDate = new Map();
  for (const event of visible) {
    if (!byDate.has(event.date)) byDate.set(event.date, []);
    byDate.get(event.date).push(event);
  }
  const shown = selected ? (byDate.get(selected) ?? []) : visible;
  const selectedNames = selected ? getHolidayLabels(selected, holidayData).names : [];

  function changeMonth(next, day = null) {
    setMonth(next);
    setSelected(day);
    setExportError("");
  }

  function selectDay(date) {
    const next = selected === date ? null : date;
    setSelected(next);
    if (next && window.matchMedia?.("(max-width: 610px)").matches) {
      requestAnimationFrame(() => dayDetails.current?.scrollIntoView({ block: "start" }));
    }
  }

  function download() {
    try {
      exportCalendar(events, month);
      setExportError("");
    } catch (e) {
      setExportError(e.message || "캘린더 파일을 내보내지 못했습니다.");
    }
  }

  return (
    <section className="payment-calendar-page">
      <header className="payment-calendar-hero">
        <div>
          <h1>결제 캘린더</h1>
          <p>한국 공휴일과 구독 결제 일정을 한 달씩 확인하세요.</p>
        </div>
        <button
          type="button"
          className="payment-calendar-today"
          onClick={() => {
            setFilter("all");
            changeMonth(today.slice(0, 7), today);
          }}
        >
          오늘로 이동
        </button>
      </header>

      <div className="payment-calendar-workspace">
        <section className="calendar-surface" aria-label="월간 달력">
          <div className="calendar-toolbar">
            <div className="calendar-month-picker" aria-label="결제 달력 월 이동">
              <button
                type="button"
                className="secondary small"
                aria-label="이전 달"
                disabled={month <= minMonth}
                onClick={() => changeMonth(shiftMonth(month, -1))}
              >
                ‹
              </button>
              <input
                aria-label="조회 월"
                type="month"
                min={minMonth}
                max={maxMonth}
                value={month}
                onChange={(event) => {
                  if (event.target.value && event.target.validity.valid)
                    changeMonth(event.target.value);
                }}
              />
              <button
                type="button"
                className="secondary small"
                aria-label="다음 달"
                disabled={month >= maxMonth}
                onClick={() => changeMonth(shiftMonth(month, 1))}
              >
                ›
              </button>
            </div>
            <button
              type="button"
              className="secondary small"
              title="선택한 달의 결제 일정 전체"
              disabled={resource.loading || Boolean(resource.error) || !events.length}
              onClick={download}
            >
              캘린더 파일 내보내기 (.ics)
            </button>
          </div>

          <Tabs values={filters} value={filter} onChange={setFilter} />
          <p className="calendar-month-meta">
            <span>
              월 전체 결제{" "}
              {loaded
                ? `${events.length}건 · ${new Set(rows.map((event) => event.date)).size}일`
                : "—"}
            </span>
            <span className="calendar-red-key">주말·공휴일</span>
          </p>
          {exportError && (
            <p role="alert" className="error">
              {exportError}
            </p>
          )}
          <Status resource={resource} />
          {holidayNotice && (
            <p className="calendar-holiday-notice" role="status">
              {holidayNotice}
            </p>
          )}

          <div className="month-calendar">
            {weekdays.map((day, index) => (
              <b
                className={`weekday${index === 0 || index === 6 ? " calendar-weekend" : ""}`}
                key={day}
              >
                {day}
              </b>
            ))}
            {Array.from({ length: offset }, (_, index) => (
              <div className="calendar-blank" key={`start-${index}`} />
            ))}
            {Array.from({ length: days }, (_, index) => {
              const day = index + 1;
              const date = `${month}-${String(day).padStart(2, "0")}`;
              const items = byDate.get(date) ?? [];
              const { names, isHoliday } = getHolidayLabels(date, holidayData);
              const weekday = (offset + index) % 7;
              const redDay = weekday === 0 || weekday === 6 || isHoliday;
              return (
                <button
                  type="button"
                  key={date}
                  className={`calendar-day${date === today ? " today" : ""}${date === selected ? " selected" : ""}${redDay ? " calendar-red-day" : ""}`}
                  aria-label={`${m}월 ${day}일 결제 ${items.length}건${names.length ? ` · ${names.join(", ")}` : ""}`}
                  aria-pressed={selected === date}
                  aria-current={date === today ? "date" : undefined}
                  onClick={() => selectDay(date)}
                >
                  <span className="calendar-date-number">{day}</span>
                  {names.length > 0 && (
                    <span
                      className={`calendar-day-label${isHoliday ? " calendar-public-holiday" : ""}`}
                    >
                      {names.join(" · ")}
                    </span>
                  )}
                  {items.slice(0, 2).map((event, itemIndex) => (
                    <small
                      className={`calendar-event calendar-event-${event.status}`}
                      key={itemIndex}
                      style={{ borderInlineStart: `2px solid ${categoryColor(event.category)}` }}
                    >
                      {event.name}
                    </small>
                  ))}
                  {items.length > 2 && (
                    <small className="calendar-event-more">＋{items.length - 2}</small>
                  )}
                </button>
              );
            })}
            {Array.from({ length: (7 - ((offset + days) % 7)) % 7 }, (_, index) => (
              <div className="calendar-blank" key={`end-${index}`} />
            ))}
          </div>
        </section>

        <aside className="calendar-side">
          <section
            className="calendar-surface calendar-spending-summary"
            aria-labelledby="calendar-spending-title"
          >
            <div className="calendar-spending-heading">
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

          <section
            className="calendar-surface calendar-details"
            aria-labelledby="calendar-details-title"
            ref={dayDetails}
          >
            <header>
              <h2 id="calendar-details-title">
                {selected ? `${m}월 ${Number(selected.slice(-2))}일 결제 일정` : "결제 목록"}
              </h2>
              {selected && (
                <button type="button" className="text-action" onClick={() => setSelected(null)}>
                  전체 일정
                </button>
              )}
            </header>
            {selectedNames.length > 0 && (
              <p className="calendar-selected-holiday">{selectedNames.join(" · ")}</p>
            )}
            {selected && shown.length > 0 && (
              <p className="calendar-selected-total">
                {filter === "all" ? "결제 합계" : "필터 적용 합계"}{" "}
                <strong>
                  {formatWon(shown.reduce((sum, event) => sum + Number(event.amount), 0))}
                </strong>
              </p>
            )}
            {!resource.loading && !resource.error && shown.length > 0 && (
              <ul className="calendar-payment-list">
                {shown.map((event, index) => (
                  <li
                    className="calendar-payment"
                    key={`${event.subscriptionId}-${event.date}-${index}`}
                  >
                    <div>
                      <b>{event.name}</b>
                      <p className="muted">
                        {event.date} · <CategoryBadge category={event.category} /> ·{" "}
                        {statusLabels[event.status]}
                      </p>
                    </div>
                    <strong>{formatWon(event.amount)}</strong>
                  </li>
                ))}
              </ul>
            )}
            {!resource.error && !resource.loading && !shown.length && (
              <p className="calendar-details-empty">
                {filter === "all"
                  ? `선택한 ${selected ? "날짜" : "달"}의 결제 항목이 없습니다.`
                  : "조건에 맞는 결제 일정이 없습니다."}
              </p>
            )}
          </section>
        </aside>
      </div>
    </section>
  );
}

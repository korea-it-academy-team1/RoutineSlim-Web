import { getApiConfig } from "../../../shared/api/apiConfig";
import * as savingsApi from "../api/savingsApi";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useEffect, useRef, useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import { shiftMonth } from "../../../shared/lib/billingCalendar";
import {
  Status,
  Empty,
  Modal,
  Field,
  FormActions,
} from "../../../shared/components/PagePrimitives";
import { monthlyAmount } from "../../../shared/lib/monthlyAmount";
import { isActiveSubscriptionStatus } from "../../../shared/lib/subscriptionRules";
import { getSubscriptions } from "../../subscriptions/api/subscriptionsApi";
import { getCancellationReportPath } from "../../reports/api/reportsApi";
import "./savingsGoalPage.css";

const defaultTasks = [
  "겹치는 구독 확인하기",
  "무료체험 종료일 확인하기",
  "잘 쓰지 않는 요금제 검토하기",
];

function validateTasks(tasks) {
  if (tasks.length > 20 || tasks.some((task) => !task || task.length > 120))
    throw new Error("실천 항목은 최대 20개이며 각 항목을 1~120자로 입력해주세요.");
  if (new Set(tasks).size !== tasks.length) throw new Error("같은 실천 항목을 두 번 입력했습니다.");
}

function calculateAutomaticTarget(subscriptions) {
  const active = (Array.isArray(subscriptions) ? subscriptions : []).filter((item) =>
    isActiveSubscriptionStatus(item.status),
  );
  const totalFor = (rows) =>
    rows.reduce((sum, item) => {
      const amount = monthlyAmount(item);
      return sum + (Number.isFinite(amount) && amount > 0 ? amount : 0);
    }, 0);
  const reviewed = totalFor(active.filter((item) => item.status === "review"));
  const total = totalFor(active);
  if (!total) return 0;
  return Math.min(1000000000, Math.max(1, Math.round(reviewed || total * 0.1)));
}

export default function SavingsGoalPage({ navigate }) {
  const today = getTodayDate();
  const browserOnly = getApiConfig().mode === "server-dev";
  const currentMonth = today.slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const [form, setForm] = useState(null);
  const [entry, setEntry] = useState(null);
  const [taskDraft, setTaskDraft] = useState(null);
  const [autoStatus, setAutoStatus] = useState("");
  const nextTaskId = useRef(0);
  const resource = useApiResource(savingsApi.getGoalPath(month));
  const report = useApiResource(
    browserOnly && month <= currentMonth ? getCancellationReportPath(month) : null,
    { live: true },
  );
  const goal = resource.data?.goal;
  const entries = [...(resource.data?.entries ?? [])]
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
  const manualSaved = resource.data?.saved ?? 0;
  const automaticSaved = report.data?.monthSavedAmount;
  const saved = Number.isFinite(automaticSaved)
    ? Math.max(manualSaved, automaticSaved)
    : manualSaved;
  const percent = goal
    ? Math.min(saved < goal.target ? 99 : Infinity, Math.round((saved / goal.target) * 100))
    : 0;
  const tasks = goal?.tasks ?? [];
  const checked = tasks.filter((_, index) => goal.completed?.[index]).length;
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const monthLocked = browserOnly && Boolean(form?.id && entries.length);

  const eligible =
    browserOnly &&
    month === currentMonth &&
    resource.data?.goal === null &&
    !resource.data.autoRegistrationSkipped &&
    !resource.error &&
    !resource.busy &&
    !form;
  const reloadGoal = resource.reload;
  useEffect(() => {
    if (!eligible) return;
    let active = true;
    setAutoStatus("이번 달 목표를 계산하는 중…");
    async function register() {
      try {
        const target = calculateAutomaticTarget(await getSubscriptions());
        if (!active) return;
        if (!target) {
          setAutoStatus("이용 중인 구독을 등록하면 이번 달 목표가 자동으로 만들어집니다.");
          return;
        }
        const registered = await savingsApi.saveGoal(
          { title: "이번 달 고정비 절약", month, target },
          defaultTasks,
          null,
          { automatic: true },
        );
        if (!active) return;
        setAutoStatus(registered ? "이번 달 목표를 자동으로 등록했습니다." : "");
        await reloadGoal();
      } catch {
        if (active) setAutoStatus("목표 자동 등록에 실패했습니다. 직접 목표를 만들 수 있습니다.");
      }
    }
    void register();
    return () => {
      active = false;
    };
  }, [eligible, month, reloadGoal]);

  function changeMonth(nextMonth) {
    setAutoStatus("");
    setTaskDraft(null);
    setMonth(nextMonth);
  }

  function openTaskEditor() {
    resource.setError("");
    setTaskDraft(
      tasks.map((text, index) => ({
        id: nextTaskId.current++,
        text,
        completed: Boolean(goal.completed?.[index]),
      })),
    );
  }

  async function saveTasks(event) {
    event.preventDefault();
    await resource.run(async () => {
      const updated = taskDraft.map(({ text }) => text.trim());
      validateTasks(updated);
      await savingsApi.updateGoalTasks(
        goal,
        taskDraft.map(({ completed }) => completed),
        updated,
      );
      setTaskDraft(null);
      await reloadGoal();
    });
  }

  function openGoal() {
    resource.setError("");
    setForm(
      goal
        ? { ...goal, tasksText: (goal.tasks ?? []).join("\n") }
        : { title: "이번 달 고정비 절약", month, target: "", tasksText: defaultTasks.join("\n") },
    );
  }

  function openEntry(record) {
    resource.setError("");
    setEntry(
      record ?? {
        title: "",
        amount: "",
        date: today.startsWith(month + "-") ? today : month + "-01",
      },
    );
  }

  async function saveGoal(event) {
    event.preventDefault();
    await resource.run(async () => {
      const tasks = form.tasksText
        .split("\n")
        .map((task) => task.trim())
        .filter(Boolean);
      if (!form.title.trim()) throw new Error("목표 이름을 입력해주세요.");
      validateTasks(tasks);
      await savingsApi.saveGoal(form, tasks, goal);
      setForm(null);
      if (form.month !== month) changeMonth(form.month);
      else await resource.reload();
    });
  }

  async function saveEntry(event) {
    event.preventDefault();
    await resource.run(async () => {
      if (!entry.title.trim()) throw new Error("절약한 내용을 입력해주세요.");
      if (!entry.date.startsWith(month + "-"))
        throw new Error("선택한 목표 월에 속하는 날짜를 입력해주세요.");
      await savingsApi.saveSavingEntry(goal, entry);
      setEntry(null);
      await resource.reload();
    });
  }

  async function toggle(index) {
    await resource.run(async () => {
      const completed = tasks.map((_, i) =>
        i === index ? !goal.completed?.[i] : Boolean(goal.completed?.[i]),
      );
      await savingsApi.updateGoalTasks(goal, completed);
      await resource.reload();
    });
  }

  async function removeEntry(id) {
    if (!confirm("절약 기록을 삭제할까요?")) return;
    await resource.run(async () => {
      await savingsApi.deleteSavingEntry(id);
      await resource.reload();
    });
  }

  async function deleteGoal() {
    if (!confirm("이 목표와 연결된 절약 내역을 모두 삭제할까요?")) return;
    await resource.run(async () => {
      await savingsApi.deleteGoal(goal);
      setAutoStatus("");
      await resource.reload();
    });
  }

  return (
    <section className="feature-page savings-goals">
      <header className="savings-goals-heading">
        <div>
          <h1>절약 목표 · 챌린지</h1>
          {browserOnly && (
            <p>기록은 이 브라우저에 저장됩니다. 회원정보에서 백업·복원할 수 있습니다.</p>
          )}
        </div>
        <div className="savings-goals-controls">
          <div className="savings-month" aria-label="목표 월 선택">
            <button
              type="button"
              aria-label="이전 달"
              disabled={resource.busy || month <= "1900-01"}
              onClick={() => changeMonth(shiftMonth(month, -1))}
            >
              ‹
            </button>
            <input
              aria-label="목표 월"
              type="month"
              min="1900-01"
              max="2199-12"
              value={month}
              disabled={resource.busy}
              onChange={(event) => {
                if (event.target.value && event.target.validity.valid)
                  changeMonth(event.target.value);
              }}
            />
            <button
              type="button"
              aria-label="다음 달"
              disabled={resource.busy || month >= "2199-12"}
              onClick={() => changeMonth(shiftMonth(month, 1))}
            >
              ›
            </button>
          </div>
          <button
            type="button"
            className="primary"
            disabled={resource.loading || resource.busy || Boolean(taskDraft) || !resource.data}
            onClick={openGoal}
          >
            {goal ? "목표 수정" : "목표 만들기"}
          </button>
        </div>
      </header>
      <Status resource={{ ...resource, error: form || entry || taskDraft ? "" : resource.error }} />
      {autoStatus && (eligible || goal) && (
        <p className="muted" role="status">
          {autoStatus}
        </p>
      )}
      {goal ? (
        <>
          <section className="savings-goal-progress" aria-label="절약 목표 진행률">
            <div className="savings-goal-progress-top">
              <div>
                <h2>{goal.title}</h2>
                <p className="savings-goal-amount">
                  <strong>{formatWon(saved)}</strong> <span>/ {formatWon(goal.target)}</span>
                </p>
              </div>
              <strong className="savings-goal-percent">{percent}%</strong>
            </div>
            <progress
              aria-label="목표 달성률"
              max={goal.target}
              value={Math.min(goal.target, saved)}
            />
            {browserOnly && month <= currentMonth && (
              <div className="savings-goal-sources">
                <span>
                  해지로 줄인 월 고정비{" "}
                  {Number.isFinite(automaticSaved) ? formatWon(automaticSaved) : "—"}{" "}
                  <small>(예상)</small>
                </span>
                <span>직접 기록 {formatWon(manualSaved)}</span>
                <small>
                  {report.error
                    ? "해지 절약액을 불러오지 못했습니다."
                    : "같은 절약을 두 번 세지 않도록 둘 중 높은 금액을 반영합니다."}
                </small>
              </div>
            )}
            <div className="savings-goal-progress-bottom">
              <p>
                {saved >= goal.target
                  ? saved > manualSaved
                    ? "예상 절약액으로 목표에 도달했습니다."
                    : "절약 목표를 달성했습니다."
                  : `목표까지 ${formatWon(goal.target - saved)} 남았습니다.`}
              </p>
              <button
                type="button"
                className="danger small"
                disabled={resource.busy || Boolean(taskDraft)}
                onClick={deleteGoal}
              >
                목표 삭제
              </button>
            </div>
          </section>
          <div className="savings-goals-grid">
            <section className="savings-goal-panel">
              <header>
                <h2>실천 체크리스트</h2>
                <div className="savings-checklist-actions">
                  <span>
                    {checked} / {tasks.length} 완료
                  </span>
                  {!taskDraft && (
                    <button
                      type="button"
                      className="secondary small"
                      disabled={resource.busy}
                      onClick={openTaskEditor}
                    >
                      실천 목표 수정
                    </button>
                  )}
                </div>
              </header>
              {taskDraft ? (
                <form
                  className="savings-task-editor"
                  aria-label="실천 목표 수정"
                  onSubmit={saveTasks}
                >
                  {resource.error && (
                    <p role="alert" className="error">
                      {resource.error}
                    </p>
                  )}
                  {taskDraft.map((item, index) => (
                    <div className="savings-task-input" key={item.id}>
                      <input
                        aria-label={`실천 항목 ${index + 1}`}
                        placeholder="실천 항목 입력"
                        required
                        maxLength={120}
                        value={item.text}
                        disabled={resource.busy}
                        onChange={(event) => {
                          const text = event.target.value;
                          setTaskDraft((rows) =>
                            rows.map((row) => (row.id === item.id ? { ...row, text } : row)),
                          );
                        }}
                      />
                      <button
                        type="button"
                        className="danger small"
                        aria-label={`실천 항목 ${index + 1} 삭제`}
                        disabled={resource.busy}
                        onClick={() =>
                          setTaskDraft((rows) => rows.filter((row) => row.id !== item.id))
                        }
                      >
                        삭제
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="secondary small"
                    disabled={resource.busy || taskDraft.length >= 20}
                    onClick={() => {
                      const id = nextTaskId.current++;
                      setTaskDraft((rows) => [...rows, { id, text: "", completed: false }]);
                    }}
                  >
                    ＋ 항목 추가
                  </button>
                  <FormActions
                    busy={resource.busy}
                    onCancel={() => {
                      resource.setError("");
                      setTaskDraft(null);
                    }}
                    label="실천 항목 저장"
                  />
                </form>
              ) : tasks.length ? (
                <ul className="savings-checklist">
                  {tasks.map((task, index) => (
                    <li key={task}>
                      <label>
                        <input
                          type="checkbox"
                          disabled={resource.busy}
                          checked={Boolean(goal.completed?.[index])}
                          onChange={() => toggle(index)}
                        />
                        <span>{task}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>실천 목표 수정에서 항목을 추가해주세요.</Empty>
              )}
              <button type="button" className="secondary small" onClick={() => navigate("trials")}>
                무료체험 관리 →
              </button>
            </section>
            <section className="savings-goal-panel">
              <header>
                <h2>
                  절약 내역 <span>{entries.length}건</span>
                </h2>
                <button
                  type="button"
                  className="primary"
                  disabled={resource.busy || Boolean(taskDraft)}
                  onClick={() => openEntry()}
                >
                  ＋ 절약 내역 기록
                </button>
              </header>
              {entries.length ? (
                <ul className="savings-goal-entries">
                  {entries.map((record) => (
                    <li key={record.id}>
                      <div>
                        <strong>{record.title}</strong>
                        <time dateTime={record.date}>{record.date}</time>
                      </div>
                      <strong>{formatWon(record.amount)}</strong>
                      <div className="savings-entry-actions">
                        {browserOnly && (
                          <button
                            type="button"
                            className="secondary small"
                            disabled={resource.busy || Boolean(taskDraft)}
                            onClick={() => openEntry(record)}
                          >
                            수정
                          </button>
                        )}
                        <button
                          type="button"
                          className="danger small"
                          disabled={resource.busy || Boolean(taskDraft)}
                          onClick={() => removeEntry(record.id)}
                        >
                          삭제
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>절약한 금액을 기록하면 목표 달성률에 반영됩니다.</Empty>
              )}
            </section>
          </div>
        </>
      ) : (
        resource.data &&
        !resource.loading && (
          <section className="savings-goal-panel savings-goals-empty">
            <h2>{monthNumber}월 절약 목표가 없습니다</h2>
            {Number.isFinite(automaticSaved) && (
              <p className="muted">해지로 줄인 월 고정비 {formatWon(automaticSaved)} (예상)</p>
            )}
            <button type="button" className="primary" onClick={openGoal}>
              새 목표 만들기
            </button>
          </section>
        )
      )}
      {form && (
        <Modal
          title="절약 목표 설정"
          error={resource.error}
          onClose={() => !resource.busy && setForm(null)}
        >
          <form onSubmit={saveGoal} className="feature-form">
            <Field label="목표 이름">
              <input
                required
                maxLength={120}
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
              />
            </Field>
            <Field label="목표 월">
              <input
                required
                type="month"
                min="1900-01"
                max="2199-12"
                disabled={monthLocked}
                value={form.month}
                onChange={(event) => setForm({ ...form, month: event.target.value })}
              />
            </Field>
            {monthLocked && (
              <p className="muted">절약 내역이 있는 목표는 월을 변경할 수 없습니다.</p>
            )}
            <Field label="절약 목표 금액 (원)">
              <input
                required
                type="number"
                min="1"
                max="1000000000"
                value={form.target}
                onChange={(event) => setForm({ ...form, target: event.target.value })}
              />
            </Field>
            <Field label="실천 항목 (한 줄에 하나, 최대 20개)">
              <textarea
                maxLength={2420}
                rows={5}
                value={form.tasksText}
                onChange={(event) => setForm({ ...form, tasksText: event.target.value })}
              />
            </Field>
            <FormActions busy={resource.busy} onCancel={() => setForm(null)} />
          </form>
        </Modal>
      )}
      {entry && (
        <Modal
          title={entry.id ? "절약 내역 수정" : "절약 내역 기록"}
          error={resource.error}
          onClose={() => !resource.busy && setEntry(null)}
        >
          <form onSubmit={saveEntry} className="feature-form">
            <Field label="절약한 내용">
              <input
                required
                maxLength={120}
                value={entry.title}
                onChange={(event) => setEntry({ ...entry, title: event.target.value })}
              />
            </Field>
            <Field label="절약 금액 (원)">
              <input
                required
                type="number"
                min="1"
                max="1000000000"
                value={entry.amount}
                onChange={(event) => setEntry({ ...entry, amount: event.target.value })}
              />
            </Field>
            <Field label="기록 날짜">
              <input
                required
                type="date"
                min={month + "-01"}
                max={month + "-" + lastDay}
                value={entry.date}
                onChange={(event) => setEntry({ ...entry, date: event.target.value })}
              />
            </Field>
            <FormActions
              busy={resource.busy}
              onCancel={() => setEntry(null)}
              label={entry.id ? "수정 저장" : "기록하기"}
            />
          </form>
        </Modal>
      )}
    </section>
  );
}

import { getApiConfig } from "../../../shared/api/apiConfig";
import * as savingsApi from "../api/savingsApi";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import { shiftMonth } from "../../../shared/lib/billingCalendar";
import {
  Status,
  Empty,
  Modal,
  Field,
  FormActions,
} from "../../../shared/components/PagePrimitives";
import "./savingsGoalPage.css";

const defaultTasks = [
  "겹치는 구독 확인하기",
  "무료체험 종료일 확인하기",
  "잘 쓰지 않는 요금제 검토하기",
];

export default function SavingsGoalPage({ navigate }) {
  const today = getTodayDate();
  const browserOnly = getApiConfig().mode === "server-dev";
  const [month, setMonth] = useState(today.slice(0, 7));
  const [form, setForm] = useState(null);
  const [entry, setEntry] = useState(null);
  const resource = useApiResource(savingsApi.getGoalPath(month));
  const goal = resource.data?.goal;
  const entries = [...(resource.data?.entries ?? [])]
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
  const saved = resource.data?.saved ?? 0;
  const percent = resource.data?.percent ?? 0;
  const tasks = goal?.tasks ?? [];
  const checked = tasks.filter((_, index) => goal.completed?.[index]).length;
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const monthLocked = browserOnly && Boolean(form?.id && entries.length);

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
      if (tasks.length > 20 || tasks.some((task) => task.length > 120))
        throw new Error("실천 항목은 최대 20개이며 한 줄에 120자까지 입력할 수 있습니다.");
      if (new Set(tasks).size !== tasks.length)
        throw new Error("같은 실천 항목을 두 번 입력했습니다.");
      await savingsApi.saveGoal(form, tasks, goal);
      setForm(null);
      if (form.month !== month) setMonth(form.month);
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
              onClick={() => setMonth(shiftMonth(month, -1))}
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
                if (event.target.value && event.target.validity.valid) setMonth(event.target.value);
              }}
            />
            <button
              type="button"
              aria-label="다음 달"
              disabled={resource.busy || month >= "2199-12"}
              onClick={() => setMonth(shiftMonth(month, 1))}
            >
              ›
            </button>
          </div>
          <button
            type="button"
            className="primary"
            disabled={resource.loading || resource.busy || !resource.data}
            onClick={openGoal}
          >
            {goal ? "목표 수정" : "목표 만들기"}
          </button>
        </div>
      </header>
      <Status resource={{ ...resource, error: form || entry ? "" : resource.error }} />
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
            <div className="savings-goal-progress-bottom">
              <p>
                {saved >= goal.target
                  ? "절약 목표를 달성했습니다."
                  : `목표까지 ${formatWon(goal.target - saved)} 남았습니다.`}
              </p>
              <button
                type="button"
                className="danger small"
                disabled={resource.busy}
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
                <span>
                  {checked} / {tasks.length} 완료
                </span>
              </header>
              {tasks.length ? (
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
                <Empty>목표 수정에서 실천 항목을 추가해주세요.</Empty>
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
                  disabled={resource.busy}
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
                            disabled={resource.busy}
                            onClick={() => openEntry(record)}
                          >
                            수정
                          </button>
                        )}
                        <button
                          type="button"
                          className="danger small"
                          disabled={resource.busy}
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

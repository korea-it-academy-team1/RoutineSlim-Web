import CategoryBadge from "../../../shared/components/CategoryBadge";
import * as subscriptionsApi from "../api/subscriptionsApi";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import {
  Heading,
  Status,
  Empty,
  Tabs,
  Stats,
  Modal,
  Field,
  FormActions,
} from "../../../shared/components/PagePrimitives";
export default function FreeTrialsPage() {
  const resource = useApiResource(subscriptionsApi.getTrialsPath(), { live: true }),
    [filter, setFilter] = useState("ALL"),
    [form, setForm] = useState(null);
  const items = Array.isArray(resource.data) ? resource.data : [];
  const today = getTodayDate();
  const days = (x) => Math.round((Date.parse(x.endDate) - Date.parse(today)) / 86400000);
  const active = items.filter((x) => x.status === "ACTIVE"),
    soon = active.filter((x) => days(x) >= 0 && days(x) <= 7);
  const visible = (
    filter === "SOON" ? [...soon] : items.filter((x) => filter === "ALL" || x.status === filter)
  ).sort(
    (a, b) =>
      Number(a.status !== "ACTIVE") - Number(b.status !== "ACTIVE") ||
      (a.endDate || "9999").localeCompare(b.endDate || "9999"),
  );
  function open(item) {
    resource.setError("");
    setForm(
      item || {
        name: "",
        category: "영상",
        endDate: getTodayDate(),
        amount: "",
        notifyDays: 3,
        status: "ACTIVE",
      },
    );
  }
  async function save(e) {
    e.preventDefault();
    await resource.run(async () => {
      await subscriptionsApi.saveTrial(form);
      setForm(null);
      await resource.reload();
    });
  }
  async function status(item) {
    await resource.run(async () => {
      await subscriptionsApi.updateTrial(item);
      await resource.reload();
    });
  }
  async function remove(item) {
    if (!confirm("이 무료체험 기록을 삭제할까요?")) return;
    await resource.run(async () => {
      await subscriptionsApi.deleteTrial(item);
      await resource.reload();
    });
  }
  return (
    <section className="feature-page">
      <Heading
        title="무료체험 관리"
        description="종료일을 확인하고 원치 않는 유료 전환을 미리 준비하세요."
      >
        <button className="primary" onClick={() => open()}>
          ＋ 무료체험 등록
        </button>
      </Heading>
      <Status resource={resource} />
      {resource.data && (
        <Stats
          items={[
            ["진행 중인 무료체험", active.length + "개"],
            ["7일 이내 종료", soon.length + "개"],
            [
              "예상 유료 전환 금액",
              formatWon(soon.reduce((n, x) => n + x.amount, 0)),
              "7일 이내 종료 항목 기준",
            ],
          ]}
        />
      )}
      <p className="feature-note">
        실제 해지는 해당 서비스에서 진행한 후 ‘해지 확인’을 표시해주세요. 종료 알림은 알림센터에서
        확인합니다.
      </p>
      <div>
        <div className="panel">
          <h2>내 무료체험</h2>
          <Tabs
            values={[
              ["ALL", "전체"],
              ["SOON", "7일 이내 종료"],
              ["ACTIVE", "진행 중"],
              ["CANCELLED", "해지 확인"],
            ]}
            value={filter}
            onChange={setFilter}
          />
          {visible.length
            ? visible.map((x) => (
                <div className="feature-row" key={x.id}>
                  <span className="feature-service-icon">{x.name.slice(0, 1)}</span>
                  <div className="feature-grow">
                    <b>{x.name}</b>
                    <p>
                      <CategoryBadge category={x.category} /> · {x.endDate} 종료 · {x.notifyDays}일
                      전 알림
                    </p>
                  </div>
                  <strong>{formatWon(x.amount)}</strong>
                  <span className={"feature-pill " + (days(x) <= 3 ? "warning" : "")}>
                    {x.status === "CANCELLED"
                      ? "해지 확인"
                      : days(x) < 0
                        ? "종료일 지남"
                        : days(x) === 0
                          ? "오늘 종료"
                          : "D−" + days(x)}
                  </span>
                  <div className="feature-actions">
                    <button
                      className="secondary small"
                      disabled={resource.busy}
                      onClick={() => open(x)}
                    >
                      수정
                    </button>
                    <button
                      className="secondary small"
                      disabled={resource.busy}
                      onClick={() => status(x)}
                    >
                      {x.status === "ACTIVE" ? "해지 확인" : "진행 중으로"}
                    </button>
                    <button
                      className="danger small"
                      disabled={resource.busy}
                      onClick={() => remove(x)}
                    >
                      삭제
                    </button>
                  </div>
                </div>
              ))
            : !resource.loading &&
              !resource.error && (
                <Empty>
                  {filter === "ALL"
                    ? "무료체험을 등록하면 종료 일정이 표시됩니다."
                    : "선택한 조건에 맞는 무료체험이 없습니다."}
                </Empty>
              )}
        </div>
      </div>
      {form && (
        <Modal
          title={form.id ? "무료체험 수정" : "무료체험 등록"}
          error={resource.error}
          onClose={() => !resource.busy && setForm(null)}
        >
          <form onSubmit={save} className="feature-form">
            <Field label="서비스 이름">
              <input
                required
                maxLength={80}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="카테고리">
              <input
                required
                maxLength={40}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </Field>
            <Field label="무료체험 종료일">
              <input
                required
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </Field>
            <Field label="전환 후 결제 금액 (원)">
              <input
                required
                type="number"
                min="0"
                max="1000000000"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </Field>
            <Field label="종료 며칠 전부터 알림">
              <input
                required
                type="number"
                min="0"
                max="30"
                value={form.notifyDays}
                onChange={(e) => setForm({ ...form, notifyDays: e.target.value })}
              />
            </Field>
            <FormActions busy={resource.busy} onCancel={() => setForm(null)} />
          </form>
        </Modal>
      )}
    </section>
  );
}

import { featuredServices } from "../utils/featuredServices";
import { useServiceCatalog } from "../hooks/useServiceCatalog";
import { getCategoryIds } from "../../../shared/api/server/subscriptionCategories";
import { getApiConfig } from "../../../shared/api/apiConfig";
import * as subscriptionsApi from "../api/subscriptionsApi";
import React, { useState } from "react";
import { getTodayDate } from "../../../shared/lib/format";
import { Modal } from "../../../shared/components/PagePrimitives";
import ServiceBadge from "./ServiceBadge";
import { validateSubscription } from "../utils/validateSubscription";
export default function SubscriptionEditor({ subscription = null, onClose, onSaved }) {
  const server = getApiConfig().mode === "server-dev";
  const categoryIds = server ? getCategoryIds() : {};
  const [form, setForm] = useState(() => ({
      name: "",
      category: server ? Object.keys(categoryIds)[0] : "영상",
      amount: "",
      cycle: "monthly",
      day: 1,
      status: "active",
      billingAnchorDate: getTodayDate(),
      ...subscription,
    })),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const remoteCatalog = useServiceCatalog();
  const catalog = server ? featuredServices : remoteCatalog;
  const chosen = catalog.find((x) => x.name === form.name),
    categories = [
      ...new Set([
        form.category,
        ...(server
          ? Object.keys(categoryIds)
          : [
              "영상",
              "OTT/영상",
              "음악",
              "멤버십",
              "생산성",
              "통신",
              "주거/생활",
              "생활/기타",
              "기타",
            ]),
      ]),
    ];
  function chooseService(service) {
    setForm((current) => ({
      ...current,
      name: service.name,
      category:
        !server || Object.hasOwn(categoryIds, service.category)
          ? service.category
          : current.category,
    }));
  }

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const validationError = validateSubscription(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await subscriptionsApi.saveSubscription(subscription, form);
      if (!saved || saved.id == null || saved.id === "")
        throw new Error(
          "서버의 저장 결과를 확인할 수 없습니다. 목록에서 반영 여부를 확인해주세요.",
        );
      window.dispatchEvent(new Event("routineslim:subscriptions"));
      onSaved(saved);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={subscription ? "고정비 수정" : "고정비 추가"}
      error={error}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="form-grid subscription-editor" onSubmit={save}>
        {server ? (
          <fieldset className="editor-wide featured-services">
            <legend>서비스 빠른 선택</legend>
            <div className="featured-services-grid">
              {featuredServices.map((service) => (
                <button
                  type="button"
                  key={service.brand}
                  disabled={busy}
                  aria-pressed={chosen === service}
                  onClick={() => chooseService(service)}
                >
                  <ServiceBadge name={service.name} />
                  <span>{service.name}</span>
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <label className="editor-wide">
            서비스 빠른 선택 · 아이콘/카테고리 자동 설정
            <select
              aria-label="서비스 빠른 선택"
              value={chosen?.name || ""}
              disabled={busy}
              onChange={(e) => {
                const service = catalog.find((x) => x.name === e.target.value);
                if (service) chooseService(service);
                else setForm({ ...form, name: "" });
              }}
            >
              <option value="">직접 입력 / 서비스 선택</option>
              <optgroup label="추천 서비스">
                {catalog.map((x) => (
                  <option key={x.name} value={x.name}>
                    {x.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
        )}
        <label className="editor-wide">
          항목 이름
          <input
            required
            maxLength={100}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <div className="service-preview editor-wide">
          <ServiceBadge name={form.name} icon={chosen?.icon} background={chosen?.background} />
          <span>
            <b>{form.name || "직접 입력한 고정비"}</b>
            {!form.name && <small>서비스를 선택하거나 항목 이름을 입력해주세요.</small>}
          </span>
        </div>
        <label>
          카테고리
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {categories.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          결제 금액 (원)
          <input
            type="number"
            min="0"
            max="2147483647"
            step="1"
            required
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
          />
        </label>
        <label>
          결제 주기
          <select value={form.cycle} onChange={(e) => setForm({ ...form, cycle: e.target.value })}>
            <option value="monthly">매월</option>
            <option value="yearly">매년</option>
            <option value="weekly">매주</option>
          </select>
        </label>
        <label>
          결제일 (1~31)
          <input
            required
            type="number"
            min="1"
            max="31"
            value={form.day}
            onChange={(e) => setForm({ ...form, day: e.target.value })}
          />
        </label>
        <label>
          기준일
          <input
            required
            type="date"
            value={form.billingAnchorDate || getTodayDate()}
            onChange={(e) => setForm({ ...form, billingAnchorDate: e.target.value })}
          />
        </label>
        <label>
          상태
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="active">이용 중</option>
            <option value="review">절약 검토</option>
          </select>
        </label>
        <div className="feature-form-actions editor-wide">
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>
            취소
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "저장 중..." : "저장"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

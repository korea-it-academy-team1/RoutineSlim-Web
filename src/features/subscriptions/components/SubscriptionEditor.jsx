import { billingCycleLabel, billingCycleUnits } from "../utils/billingCycle";
import { featuredServices, normalizeServiceName } from "../../../shared/lib/featuredServices";
import { useServiceCatalog } from "../hooks/useServiceCatalog";
import { extraSubscriptionCategories } from "../../../shared/api/server/webSubscriptionCategory";
import { categoryId, getCategoryIds } from "../../../shared/api/server/subscriptionCategories";
import { getApiConfig } from "../../../shared/api/apiConfig";
import * as subscriptionsApi from "../api/subscriptionsApi";
import React, { useRef, useState } from "react";
import { formatWon, getTodayDate } from "../../../shared/lib/format";
import { Modal } from "../../../shared/components/PagePrimitives";
import ServiceBadge from "./ServiceBadge";
import { SUBSCRIPTION_STATUS_LABELS } from "../utils/subscriptionStatus";
import { validateSubscription } from "../utils/validateSubscription";
const recommendedBrands = new Set(["netflix", "youtube", "spotify", "icloud", "coupang", "notion"]);

export default function SubscriptionEditor({ subscription = null, onClose, onSaved }) {
  const server = getApiConfig().mode === "server-dev";
  const categoryIds = server ? getCategoryIds() : {};
  const [form, setForm] = useState(() => ({
      name: "",
      category: server ? Object.keys(categoryIds)[0] : "영상",
      amount: "",
      cycle: "monthly",
      cycleInterval: 1,
      trialEndDate: "",
      day: server ? Number(getTodayDate().slice(8)) : 1,
      status: "active",
      billingAnchorDate: getTodayDate(),
      ...subscription,
    })),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [serviceSearch, setServiceSearch] = useState("");
  const [serviceCategory, setServiceCategory] = useState("recommended");
  const nameInput = useRef(null);
  const remoteCatalog = useServiceCatalog();
  const catalog = server ? featuredServices : remoteCatalog;
  const chosen = catalog.find((x) => x.name === form.name),
    categories = [
      ...new Set([
        form.category,
        ...(server
          ? [...Object.keys(categoryIds), ...extraSubscriptionCategories]
          : ["영상", "음악", "멤버십", "생산성", "통신", "주거/생활", "생활/기타", "기타"]),
      ]),
    ];
  const serviceCategories = [...new Set(catalog.map((service) => service.category))];
  const query = normalizeServiceName(serviceSearch);
  const visibleServices = catalog.filter(
    (service) =>
      (serviceCategory === "recommended"
        ? Boolean(query) || recommendedBrands.has(service.brand)
        : !serviceCategory || service.category === serviceCategory) &&
      (!query ||
        normalizeServiceName(service.name).includes(query) ||
        service.aliases?.test(query)),
  );
  function enterCustomService() {
    const name = serviceSearch.trim();
    if (name) setForm((current) => ({ ...current, name: name.slice(0, 100) }));
    nameInput.current?.focus();
  }

  function chooseService(service) {
    setForm((current) => ({
      ...current,
      name: service.name,
      category:
        !server ||
        categoryId(service.category) ||
        extraSubscriptionCategories.includes(service.category)
          ? service.category
          : current.category,
    }));
  }

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const validationError =
      validateSubscription(form) ||
      (server && form.status === "trial" && !form.trialEndDate
        ? "체험 종료일을 입력해주세요."
        : null);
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
        <section className="editor-section editor-wide" aria-label="서비스 정보">
          <h3 className="editor-wide">서비스 정보</h3>
          {server ? (
            <fieldset className="editor-wide service-picker">
              <legend>서비스 빠른 선택</legend>
              <div className="service-picker-search">
                <label>
                  서비스 검색
                  <input
                    type="search"
                    placeholder="넷플릭스, 노션, iCloud…"
                    value={serviceSearch}
                    disabled={busy}
                    onChange={(event) => setServiceSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.preventDefault();
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="secondary"
                  onClick={enterCustomService}
                  disabled={busy}
                >
                  직접 입력
                </button>
              </div>
              <div className="service-picker-filters" role="group" aria-label="서비스 분류 필터">
                {[
                  ["recommended", "추천"],
                  ["", "전체"],
                  ...serviceCategories.map((name) => [name, name]),
                ].map(([value, label]) => (
                  <button
                    type="button"
                    key={label}
                    disabled={busy}
                    aria-pressed={serviceCategory === value && !(value === "recommended" && query)}
                    onClick={() => {
                      if (value === "recommended") setServiceSearch("");
                      setServiceCategory(value);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {visibleServices.length ? (
                <ul className="service-picker-results" aria-label="서비스 목록">
                  {visibleServices.map((service) => (
                    <li key={service.brand}>
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={chosen === service}
                        onClick={() => chooseService(service)}
                      >
                        <ServiceBadge name={service.name} />
                        <span>
                          <strong>{service.name}</strong>
                          <small>{service.category}</small>
                        </span>
                        {chosen === service && (
                          <span className="service-picker-check" aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p role="status">일치하는 서비스가 없습니다. 직접 입력할 수 있습니다.</p>
              )}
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
          <label>
            항목 이름
            <input
              required
              ref={nameInput}
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label>
            카테고리
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {categories.map((x) => (
                <option key={x} value={x}>
                  {server && extraSubscriptionCategories.includes(x) && !categoryId(x)
                    ? `${x} (이 브라우저)`
                    : x}
                </option>
              ))}
            </select>
          </label>
        </section>
        <section className="editor-section editor-wide" aria-label="결제 정보">
          <h3 className="editor-wide">결제 정보</h3>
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
            <select
              value={form.cycle}
              onChange={(e) => setForm({ ...form, cycle: e.target.value })}
            >
              <option value="monthly">매월</option>
              <option value="yearly">매년</option>
              <option value="weekly">매주</option>
            </select>
          </label>
          {server && (
            <label>
              반복 간격 ({billingCycleUnits[form.cycle]})
              <input
                required
                type="number"
                min="1"
                max="99"
                value={form.cycleInterval}
                onChange={(event) => setForm({ ...form, cycleInterval: event.target.value })}
              />
            </label>
          )}
          {!server && (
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
          )}
          <label>
            기준일
            <input
              required
              type="date"
              value={form.billingAnchorDate}
              onChange={(event) => {
                const date = event.target.value;
                setForm({
                  ...form,
                  billingAnchorDate: date,
                  day: server ? Number(date.slice(8)) : form.day,
                });
              }}
            />
          </label>
        </section>
        <section className="editor-section editor-wide" aria-label="구독 상태">
          <h3 className="editor-wide">구독 상태</h3>
          <label>
            상태
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {(server
                ? ["active", "review", "trial", "paused", ...(subscription ? ["canceled"] : [])]
                : ["active", "review"]
              ).map((status) => (
                <option key={status} value={status}>
                  {SUBSCRIPTION_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
          {server && form.status === "trial" && (
            <label>
              체험 종료일
              <input
                type="date"
                required
                value={form.trialEndDate || ""}
                onChange={(event) => setForm({ ...form, trialEndDate: event.target.value })}
              />
            </label>
          )}
        </section>
        <div className="editor-footer editor-wide">
          {form.name && (
            <div className="editor-summary">
              <ServiceBadge name={form.name} icon={chosen?.icon} background={chosen?.background} />
              <div>
                <strong>{form.name}</strong>
                {String(form.amount).trim() !== "" && (
                  <small>
                    {formatWon(Number(form.amount))} ·{" "}
                    {billingCycleLabel(form.cycle, Number(form.cycleInterval))}
                  </small>
                )}
              </div>
            </div>
          )}
          <div className="feature-form-actions">
            <button type="button" className="secondary" disabled={busy} onClick={onClose}>
              취소
            </button>
            <button className="primary" disabled={busy}>
              {busy ? "저장 중..." : "저장"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

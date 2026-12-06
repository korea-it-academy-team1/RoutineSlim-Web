import * as supportApi from "../api/supportApi";
import sampleFaqs from "../api/sampleFaqs.json";
import sampleNotices from "../api/sampleNotices.json";
import { getApiConfig } from "../../../shared/api/apiConfig";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useState } from "react";
import SupportChat from "../components/SupportChat";

import {
  Heading,
  Status,
  Empty,
  Tabs,
  Modal,
  Field,
  FormActions,
} from "../../../shared/components/PagePrimitives";
import { dateText } from "../../../shared/lib/format";
const sampleContent = { faqs: sampleFaqs, notices: sampleNotices };

export default function SupportCenterPage({ user, navigate }) {
  const server = getApiConfig().mode === "server-dev";
  const [tab, setTab] = useState("faqs"),
    [search, setSearch] = useState(""),
    [form, setForm] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const resource = useApiResource(tab === "chat" ? null : supportApi.getSupportPath(tab, user));
  const showingSamples =
    server &&
    Boolean(sampleContent[tab]) &&
    !resource.loading &&
    !resource.error &&
    Array.isArray(resource.data) &&
    resource.data.length === 0;
  const content = showingSamples ? sampleContent[tab] : resource.data || [];
  const rows = content.filter((x) =>
    (x.title + " " + (x.content || "") + " " + (x.answer || ""))
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const selected = content.find((item) => item.id === selectedId);
  function selectTab(nextTab) {
    setSelectedId(null);
    setSearch("");
    setTab(nextTab);
  }
  async function send(e) {
    e.preventDefault();
    await resource.run(async () => {
      await supportApi.createInquiry(form);
      setForm(null);
      setTab("inquiries");
      if (tab === "inquiries") await resource.reload();
    });
  }
  async function remove(x) {
    if (!confirm("문의와 답변을 삭제할까요?")) return;
    await resource.run(async () => {
      await supportApi.deleteInquiry(x);
      await resource.reload();
    });
  }
  function open() {
    if (!user) {
      navigate("login");
      return;
    }
    if (server) {
      selectTab("chat");
      return;
    }
    resource.setError("");
    setForm({ category: "서비스 이용", title: "", content: "" });
  }
  return (
    <section className="feature-page">
      <Heading title="고객센터" description="궁금한 점을 확인하고 도움이 필요하면 문의해주세요.">
        <button className="primary" onClick={open}>
          {user ? "문의하기" : "로그인 후 문의하기"}
        </button>
      </Heading>
      {tab !== "chat" && <Status resource={resource} />}
      <section className="panel">
        <Tabs
          values={[
            ["faqs", "FAQ"],
            ["notices", "공지사항"],
            server ? ["chat", "AI 문의"] : ["inquiries", "내 문의"],
          ]}
          value={tab}
          onChange={selectTab}
        />
        {tab === "chat" ? (
          user ? (
            <SupportChat key={user} user={user} />
          ) : (
            <Empty>AI 문의는 로그인 후 이용할 수 있습니다.</Empty>
          )
        ) : selected ? (
          <article className="feature-detail-content">
            <button type="button" onClick={() => setSelectedId(null)}>
              목록으로
            </button>
            <h2>{selected.title}</h2>
            <span className="feature-pill">{selected.category}</span>
            <small>{showingSamples ? "예시" : dateText(selected.createdAt)}</small>
            <p>{selected.content}</p>
          </article>
        ) : (
          <>
            {showingSamples && (
              <p>{tab === "faqs" ? "예시 FAQ를 표시합니다." : "예시 공지사항을 표시합니다."}</p>
            )}
            <div className="feature-search">
              <input
                aria-label="고객센터 검색"
                placeholder="궁금한 내용을 검색해보세요"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {tab === "inquiries" && !user ? (
              <Empty>내 문의 내역은 로그인 후 확인할 수 있습니다.</Empty>
            ) : rows.length ? (
              rows.map((x) =>
                tab !== "inquiries" ? (
                  <button
                    type="button"
                    className="support-list-item"
                    key={x.id}
                    onClick={() => setSelectedId(x.id)}
                  >
                    <span className="feature-pill">{x.category}</span>
                    <strong>{x.title}</strong>
                    <small>{showingSamples ? "예시" : dateText(x.createdAt)}</small>
                  </button>
                ) : (
                  <details className="feature-details" key={x.id}>
                    <summary>
                      <span className="feature-pill">
                        {tab === "inquiries"
                          ? x.status === "ANSWERED"
                            ? "답변 완료"
                            : "답변 대기"
                          : x.category}
                      </span>
                      <strong>{x.title}</strong>
                      <small>{showingSamples ? "예시" : dateText(x.createdAt)}</small>
                    </summary>
                    <div className="feature-detail-content">
                      <p>{x.content}</p>
                      {x.answer && (
                        <div className="feature-answer">
                          <b>관리자 답변</b>
                          <p>{x.answer}</p>
                          <small>{dateText(x.answeredAt)}</small>
                        </div>
                      )}
                      {tab === "inquiries" && (
                        <button
                          className="danger small"
                          disabled={resource.busy}
                          onClick={() => remove(x)}
                        >
                          문의 삭제
                        </button>
                      )}
                    </div>
                  </details>
                ),
              )
            ) : (
              !resource.loading &&
              !resource.error && (
                <Empty>
                  {search
                    ? "검색 결과가 없습니다."
                    : tab === "inquiries"
                      ? "등록한 문의가 없습니다."
                      : tab === "notices"
                        ? "공개된 공지사항이 없습니다."
                        : "공개된 FAQ가 없습니다."}
                </Empty>
              )
            )}
          </>
        )}
      </section>
      {form && (
        <Modal
          title="문의하기"
          error={resource.error}
          onClose={() => !resource.busy && setForm(null)}
        >
          <form className="feature-form" onSubmit={send}>
            <Field label="문의 유형">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {["서비스 이용", "회원·인증", "데이터 관리", "기타"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="제목">
              <input
                required
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </Field>
            <Field label="문의 내용">
              <textarea
                required
                rows={6}
                maxLength={5000}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
              />
            </Field>
            <FormActions busy={resource.busy} onCancel={() => setForm(null)} label="문의 등록" />
          </form>
        </Modal>
      )}
    </section>
  );
}

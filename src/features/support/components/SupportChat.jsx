import React, { useState } from "react";
import { Empty, Field, Status } from "../../../shared/components/PagePrimitives";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import { dateText } from "../../../shared/lib/format";
import { askChatbot, getChatHistoryPath } from "../api/supportApi";

export default function SupportChat() {
  const [page, setPage] = useState(0);
  const [question, setQuestion] = useState("");
  const [latest, setLatest] = useState(null);
  const resource = useApiResource(getChatHistoryPath(page));
  const history = resource.data?.content ?? [];
  const totalPages = resource.data?.totalPages ?? resource.data?.page?.totalPages ?? 0;
  const showLatest =
    page === 0 &&
    latest &&
    (history[0]?.question !== latest.question || history[0]?.answer !== latest.answer);

  function send(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    void resource.run(async () => {
      const response = await askChatbot(text);
      const answer = response?.choices?.[0]?.message?.content;
      if (typeof answer !== "string" || !answer.trim())
        throw new Error("AI 답변을 가져오지 못했습니다.");
      setLatest({ question: text, answer });
      setQuestion("");
      if (page === 0) await resource.reload().catch(() => {});
      else setPage(0);
    });
  }

  return (
    <section>
      <h2>AI 문의</h2>
      <form className="feature-form" onSubmit={send}>
        <Field label="루틴슬림 사용법에 관한 질문">
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            required
            maxLength={2000}
            rows={3}
            disabled={resource.busy}
          />
        </Field>
        <div className="feature-form-actions">
          <button type="submit" className="primary" disabled={resource.busy || !question.trim()}>
            {resource.busy ? "답변을 기다리는 중…" : "질문 보내기"}
          </button>
        </div>
      </form>
      <Status resource={resource} />
      {showLatest && (
        <article className="feature-inquiry" aria-live="polite">
          <h3 className="post-body">{latest.question}</h3>
          <p className="post-body feature-answer">{latest.answer}</p>
        </article>
      )}
      {history.map((entry) => (
        <article className="feature-inquiry" key={entry.chatId}>
          <div className="panel-heading">
            <h3 className="post-body">{entry.question}</h3>
            <small>{dateText(entry.createdAt)}</small>
          </div>
          <p className="post-body feature-answer">{entry.answer}</p>
        </article>
      ))}
      {resource.data && !history.length && !showLatest && <Empty>아직 문의 기록이 없습니다.</Empty>}
      {(totalPages > 1 || page > 0) && (
        <nav className="feature-pagination" aria-label="문의 기록 페이지">
          <button
            className="secondary small"
            disabled={page === 0 || resource.busy || resource.loading}
            onClick={() => setPage(page - 1)}
          >
            이전
          </button>
          <span>{page + 1} 페이지</span>
          <button
            className="secondary small"
            disabled={page + 1 >= totalPages || resource.busy || resource.loading}
            onClick={() => setPage(page + 1)}
          >
            다음
          </button>
        </nav>
      )}
    </section>
  );
}

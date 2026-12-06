import React, { useLayoutEffect, useRef, useState } from "react";
import { Empty, Field, FormFeedback, Status } from "../../../shared/components/PagePrimitives";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import { askChatbot, getChatHistoryPath } from "../api/supportApi";
import "./supportChat.css";

function includesTurn(entry, turn) {
  return (
    entry &&
    entry.chatId !== turn.previousId &&
    entry.question === turn.question &&
    entry.answer === turn.answer
  );
}

const chatTime = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Seoul",
});
const hiddenStorageKey = (user) => `routineslim.support-chat.hidden.v1.${user}`;

function readHiddenMessages(key) {
  const data = JSON.parse(localStorage.getItem(key) ?? "[]");
  return new Set(Array.isArray(data) ? data : []);
}

function ChatMessage({ role, content, timestamp, onDelete }) {
  if (content === undefined) return null;
  // The server sends timezone-free Korean local timestamps. Optimistic messages use UTC ISO.
  const date = timestamp
    ? new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(timestamp) ? timestamp : timestamp + "+09:00")
    : null;
  const question = role === "question";
  return (
    <div className={`support-chat-bubble support-chat-${role}`}>
      <b>{question ? "나" : "구름이"}</b>
      {content ?? "답변을 작성하고 있어요…"}
      {(onDelete || (date && Number.isFinite(date.getTime()))) && (
        <div className="support-chat-message-meta">
          {date && Number.isFinite(date.getTime()) && (
            <time dateTime={date.toISOString()}>{chatTime.format(date)}</time>
          )}
          {onDelete && (
            <button type="button" className="support-chat-delete" onClick={onDelete}>
              {question ? "질문 삭제" : "답변 삭제"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ChatTurn({ question, answer, createdAt, askedAt, answeredAt, onDelete }) {
  return (
    <article className="support-chat-turn">
      <ChatMessage
        role="question"
        content={question}
        timestamp={askedAt ?? createdAt}
        onDelete={onDelete && (() => onDelete("question"))}
      />
      <ChatMessage
        role="answer"
        content={answer}
        timestamp={answeredAt ?? createdAt}
        onDelete={onDelete && (() => onDelete("answer"))}
      />
    </article>
  );
}

export default function SupportChat({ user }) {
  const storageKey = hiddenStorageKey(user);
  const [hidden, setHidden] = useState(() => {
    try {
      return readHiddenMessages(storageKey);
    } catch {
      return new Set();
    }
  });
  const [deleteError, setDeleteError] = useState("");
  const [page, setPage] = useState(0);
  const [question, setQuestion] = useState("");
  const [sendError, setSendError] = useState("");
  const [latest, setLatest] = useState(null);
  const transcript = useRef(null);
  const resource = useApiResource(getChatHistoryPath(page));
  const history = resource.data?.content ?? [];
  const visibleHistory = history.filter(
    ({ chatId }) => !hidden.has(`${chatId}:question`) || !hidden.has(`${chatId}:answer`),
  );
  const totalPages = resource.data?.totalPages ?? resource.data?.page?.totalPages ?? 0;
  const showLatest = page === 0 && latest && !includesTurn(history[0], latest);

  useLayoutEffect(() => {
    const panel = transcript.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [resource.data, latest, page]);

  function deleteMessage(id, role) {
    setDeleteError("");
    try {
      const stored = readHiddenMessages(storageKey);
      stored.add(`${id}:${role}`);
      localStorage.setItem(storageKey, JSON.stringify([...stored]));
      setHidden(stored);
    } catch {
      setDeleteError("이 브라우저에서 삭제 상태를 저장할 수 없습니다. 저장소 권한을 확인해주세요.");
    }
  }

  function send(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text || resource.busy || page !== 0) return;
    void resource.run(async () => {
      setSendError("");
      const pending = {
        question: text,
        answer: null,
        askedAt: new Date().toISOString(),
        previousId: history[0]?.chatId,
      };
      setLatest(pending);
      try {
        const response = await askChatbot(text);
        const answer = response?.choices?.[0]?.message?.content;
        if (typeof answer !== "string" || !answer.trim())
          throw new Error("AI 답변을 가져오지 못했습니다.");
        setLatest({ ...pending, answer, answeredAt: new Date().toISOString() });
        setQuestion("");
      } catch (error) {
        setLatest(latest);
        const needsGroqKey =
          (error.status === 503 && error.message.includes("설정되지")) ||
          (error.status === 500 && error.message.includes("AI 서비스 인증 오류"));
        setSendError(
          needsGroqKey
            ? "서버의 GROQ_API_KEY가 유효한지 확인하고 서버를 재시작해 주세요. 질문은 아래에 남아 있습니다."
            : error.message,
        );
        return;
      }
      await resource
        .reload()
        .then(() => setLatest(null))
        .catch(() => {});
    });
  }

  return (
    <section className="support-chat" aria-label="AI 문의">
      {(totalPages > 1 || page > 0) && (
        <nav className="feature-pagination" aria-label="문의 기록 페이지">
          <button
            className="secondary small"
            disabled={page + 1 >= totalPages || resource.busy || resource.loading}
            onClick={() => setPage(page + 1)}
          >
            이전 대화
          </button>
          <button
            className="secondary small"
            disabled={page === 0 || resource.busy || resource.loading}
            onClick={() => setPage(page - 1)}
          >
            더 최근 대화
          </button>
        </nav>
      )}
      <p className="support-chat-storage-note">삭제한 메시지는 이 브라우저에서만 숨겨집니다.</p>
      <div className="support-chat-log" role="log" aria-label="대화 내용" ref={transcript}>
        <div className="support-chat-turns">
          {[...visibleHistory].reverse().map((entry) => (
            <ChatTurn
              key={entry.chatId}
              createdAt={entry.createdAt}
              question={hidden.has(`${entry.chatId}:question`) ? undefined : entry.question}
              answer={hidden.has(`${entry.chatId}:answer`) ? undefined : entry.answer}
              onDelete={
                user && entry.chatId != null
                  ? (role) => deleteMessage(entry.chatId, role)
                  : undefined
              }
            />
          ))}
          {showLatest && <ChatTurn {...latest} />}
          {resource.data && !visibleHistory.length && !showLatest && (
            <Empty>아직 문의 기록이 없습니다.</Empty>
          )}
        </div>
      </div>
      <Status resource={resource} />
      <FormFeedback error={deleteError} />
      {page === 0 && <FormFeedback error={sendError} />}
      {page === 0 && (
        <form className="support-chat-composer" onSubmit={send}>
          <Field label="루틴슬림 사용법에 관한 질문">
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              required
              maxLength={2000}
              rows={2}
              disabled={resource.busy}
            />
          </Field>
          <button type="submit" className="primary" disabled={resource.busy || !question.trim()}>
            질문 보내기
          </button>
        </form>
      )}
    </section>
  );
}

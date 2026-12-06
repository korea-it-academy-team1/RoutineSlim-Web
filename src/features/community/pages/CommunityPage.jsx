import { getApiConfig } from "../../../shared/api/apiConfig";
import { formatWon } from "../../../shared/lib/format";
import PartyFields from "../components/PartyFields";
import * as communityApi from "../api/communityApi";
import { FormattingToolbar, FormattedPostContent, PostExcerpt } from "../components/PostContent";
import React, { useEffect, useMemo, useRef, useState } from "react";

import { isPostImage, readPostImages, writePostImages } from "../utils/postImageStorage";
import "./communityPage.css";

const boards = { FREE: "자유", REVIEW: "후기", PARTY: "파티 모집" };
const categories = ["자유", "절약 팁", "추천", "질문"];

const empty = {
  title: "",
  category: "자유",
  content: "",
  images: [],
  tags: "",
};

export default function CommunityPage({ user, initialPostId }) {
  const server = getApiConfig().mode === "server-dev";
  const [partyRequests, setPartyRequests] = useState([]);
  const [composing, setComposing] = useState(false);
  const [posts, setPosts] = useState([]);
  const [postList, setPostList] = useState({ loading: true, error: null });
  const [listVersion, setListVersion] = useState(0);
  const [selected, setSelected] = useState(null);
  const [comments, setComments] = useState([]);
  const [likes, setLikes] = useState({ likes: 0, liked: false });
  const initialDraft = server
    ? { ...empty, board: "FREE", currentMembers: 1, maxMembers: 4 }
    : empty;
  const [draft, setDraft] = useState(initialDraft);
  const [edit, setEdit] = useState(null);
  const [comment, setComment] = useState("");
  const [search, setSearch] = useState("");
  const [localImages, setLocalImages] = useState(() => new Map());
  const [filter, setFilter] = useState("전체");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [readingImages, setReadingImages] = useState(false);
  const [loading, setLoading] = useState(false);

  const composeInput = useRef(null);
  const locked = useRef(false);
  const imageReadPending = useRef(false);
  const detailVersion = useRef(0);

  const draftKey = "routineslim:post-draft:" + user;

  async function load() {
    const value = await communityApi.getPosts();
    setPosts(value);
    window.dispatchEvent(new Event("routineslim:community"));
  }

  useEffect(() => {
    if (!server || !user) return;
    let active = true;
    readPostImages(user)
      .then((images) => {
        if (active) setLocalImages((current) => new Map([...images, ...current]));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [server, user]);

  function imagesFor(post) {
    return server ? (localImages.get(String(post.id)) ?? []) : (post.images ?? []);
  }

  async function saveImages(postId, images) {
    if (!server || (!images.length && !localImages.has(String(postId)))) return;
    try {
      if (postId == null) throw Error("게시글 번호를 확인할 수 없습니다.");
      await writePostImages(user, postId, images);
      setLocalImages((current) => new Map(current).set(String(postId), images));
    } catch {
      setError("게시글은 처리됐지만 이 브라우저의 이미지 저장 상태를 업데이트하지 못했습니다.");
    }
  }

  useEffect(() => {
    let active = true;
    let refreshing = false;
    async function refresh() {
      if (refreshing || locked.current) return;
      refreshing = true;
      try {
        const value = await communityApi.getPosts();
        if (active) {
          if (!locked.current) setPosts(value);
          setPostList({ loading: false, error: null });
        }
      } catch (error) {
        if (active) setPostList({ loading: false, error });
      } finally {
        refreshing = false;
      }
    }
    void refresh();
    if (server) window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      detailVersion.current++;
    };
  }, [listVersion, server]);

  useEffect(() => {
    let active = true;

    if (initialPostId) {
      communityApi
        .getPost(initialPostId)
        .then((post) => {
          if (active) open(post);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    }

    return () => {
      active = false;
    };
  }, [initialPostId]);

  useEffect(() => {
    function searchTag(event) {
      setSearch(String(event.detail || ""));
      setPage(1);
      back();
    }

    window.addEventListener("routineslim:community-search", searchTag);

    return () => window.removeEventListener("routineslim:community-search", searchTag);
  }, []);

  const filtered = useMemo(
    () =>
      posts.filter(
        (p) =>
          (filter === "전체" || p.category === filter) &&
          (p.title + " " + p.content + " " + (p.tags || []).join(" "))
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [posts, filter, search],
  );

  const pages = Math.max(1, Math.ceil(filtered.length / 10));

  useEffect(() => {
    setPage((current) => Math.min(current, pages));
  }, [pages]);

  async function act(work) {
    if (locked.current) return;

    locked.current = true;
    setBusy(true);
    setError("");

    try {
      await work();
    } catch (e) {
      setError(e.message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function open(post) {
    const version = ++detailVersion.current;

    setSelected(post);
    setEdit(null);
    setComment("");
    setComments([]);
    setPartyRequests([]);
    setLikes({ likes: 0, liked: false });
    setLoading(true);
    setError("");

    try {
      if (server) await communityApi.recordPostView(post);
      const [current, cs, counts, views] = await Promise.all([
        communityApi.getPost(post.id),
        communityApi.getPostComments(post),
        server ? null : communityApi.getPostLikeCount(post),
        server ? null : communityApi.recordPostView(post),
      ]);

      const requests =
        server && current.board === "PARTY" && current.mine
          ? await communityApi.getPartyRequests(current)
          : [];
      if (version === detailVersion.current) {
        const viewed = {
          ...current,
          viewCount: views?.viewCount ?? current.viewCount ?? 0,
        };

        setSelected(viewed);
        setComments(cs);
        if (counts) setLikes(counts);
        setPartyRequests(requests);

        setPosts((items) => items.map((item) => (item.id === viewed.id ? viewed : item)));
      }
    } catch (e) {
      if (version === detailVersion.current) {
        setError(e.message);
      }
    } finally {
      if (version === detailVersion.current) {
        setLoading(false);
      }
    }
  }

  function back() {
    detailVersion.current++;
    setSelected(null);
    setEdit(null);
    setLoading(false);
    setError("");
  }

  async function create(e) {
    e.preventDefault();
    if (imageReadPending.current) return;

    await act(async () => {
      const saved = await communityApi.createPost(draft);
      await saveImages(saved?.id, draft.images);

      try {
        localStorage.removeItem(draftKey);
      } catch {}

      setDraft(initialDraft);
      setComposing(false);
      setPage(1);

      await load();
    });
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (imageReadPending.current) return;

    await act(async () => {
      const updated = await communityApi.updatePost(selected, edit);

      setSelected(updated);
      setEdit(null);
      await saveImages(updated.id, edit.images);
      if (server)
        setPartyRequests(
          updated.board === "PARTY" ? await communityApi.getPartyRequests(updated) : [],
        );

      await load();
    });
  }

  async function addComment(e) {
    e.preventDefault();

    const value = comment.trim();
    if (!value) return;

    await act(async () => {
      await communityApi.createComment(selected, value);

      setComment("");

      setComments(await communityApi.getPostComments(selected));
    });
  }

  async function changeComment(c) {
    const value = prompt("댓글 수정", c.content);

    if (!value?.trim()) return;

    await act(async () => {
      await communityApi.updateComment(selected, c, value);

      setComments(await communityApi.getPostComments(selected));
    });
  }

  async function deleteComment(c) {
    if (!confirm("댓글을 삭제할까요?")) return;

    await act(async () => {
      await communityApi.deleteComment(selected, c);

      setComments(await communityApi.getPostComments(selected));
    });
  }

  async function like() {
    await act(async () => {
      const value = await communityApi.togglePostLike(selected);

      setLikes(value);
    });
  }

  async function report() {
    const reason = prompt("신고 사유를 입력해주세요");

    if (!reason?.trim()) return;

    if (reason.trim().length > 500) {
      setError("신고 사유는 500자 이하로 입력해주세요.");
      return;
    }

    await act(async () => {
      await communityApi.reportPost(selected, reason);

      alert("신고가 접수되었습니다");
    });
  }

  async function remove() {
    if (!confirm("게시글을 삭제할까요?")) return;

    await act(async () => {
      await communityApi.deletePost(selected);

      back();
      await saveImages(selected.id, []);
      await load();
    });
  }

  async function selectImages(e, isEdit = false) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";

    const model = isEdit ? edit : draft;
    if (!files.length || imageReadPending.current || !model) return;
    imageReadPending.current = true;
    setReadingImages(true);
    setError("");

    try {
      if (files.length + model.images.length > 3) {
        throw Error("이미지는 최대 3장입니다.");
      }

      for (const file of files) {
        if (
          !["image/jpeg", "image/png", "image/gif"].includes(file.type) ||
          file.size > 3 * 1024 * 1024
        ) {
          throw Error("JPG, PNG, GIF 파일은 각 3MB까지 가능합니다.");
        }
      }

      const images = await Promise.all(
        files.map(
          (file) =>
            new Promise((resolve, reject) => {
              const reader = new FileReader();

              reader.onload = () => resolve(reader.result);
              reader.onerror = () => reject(Error("이미지를 읽을 수 없습니다."));

              reader.readAsDataURL(file);
            }),
        ),
      );

      (isEdit ? setEdit : setDraft)((previous) =>
        previous
          ? {
              ...previous,
              images: [...previous.images, ...images].slice(0, 3),
            }
          : previous,
      );
    } catch (e) {
      setError(e.message);
    } finally {
      imageReadPending.current = false;
      setReadingImages(false);
    }
  }

  async function saveDraft() {
    await act(async () => {
      await communityApi.saveDraft(draft);

      alert("계정에 임시저장했습니다. 첨부 이미지도 함께 저장됩니다.");
    });
  }

  async function restoreDraft() {
    await act(async () => {
      const result = await communityApi.getDraft();
      let saved = result.draft;

      if (!saved) {
        try {
          saved = JSON.parse(localStorage.getItem(draftKey) || "null");
        } catch {}

        if (saved) {
          saved = {
            ...empty,
            ...saved,
            images: [],
          };

          await communityApi.saveDraft(saved);

          try {
            localStorage.removeItem(draftKey);
          } catch {}
        }
      }

      if (!saved) {
        throw Error("저장된 임시글이 없습니다.");
      }

      if (
        (draft.title || draft.content || draft.images.length) &&
        !confirm("현재 작성 내용을 임시글로 교체할까요?")
      ) {
        return;
      }

      setDraft({
        ...empty,
        ...saved,
        images: saved.images || [],
      });
    });
  }

  async function deleteDraft() {
    if (!confirm("계정에 저장된 임시글을 삭제할까요?")) {
      return;
    }

    await act(async () => {
      await communityApi.deleteDraft();

      try {
        localStorage.removeItem(draftKey);
      } catch {}

      setDraft(initialDraft);
    });
  }

  function formatText(before, after) {
    const input = composeInput.current;
    if (!input) return;

    const start = input.selectionStart;
    const end = input.selectionEnd;
    const selectedText = draft.content.slice(start, end) || "내용";

    if (draft.content.length + before.length + after.length + (start === end ? 2 : 0) > 5000) {
      setError("내용은 5,000자 이하로 입력해주세요.");
      return;
    }

    setDraft({
      ...draft,
      content:
        draft.content.slice(0, start) + before + selectedText + after + draft.content.slice(end),
    });

    requestAnimationFrame(() => {
      input.focus();

      input.setSelectionRange(start + before.length, start + before.length + selectedText.length);
    });
  }

  function mediaInputs(model, setModel, isEdit) {
    return (
      <>
        <label className="community-attachment">
          <strong>이미지 첨부</strong>
          <small>JPG, PNG, GIF · 최대 3장 · 장당 3MB</small>
          {server && <small>첨부 이미지는 현재 계정의 이 브라우저에서만 보입니다.</small>}
          <input
            aria-label="이미지 첨부"
            type="file"
            accept="image/jpeg,image/png,image/gif"
            multiple
            disabled={busy || readingImages}
            onChange={(e) => selectImages(e, isEdit)}
          />
        </label>

        {readingImages && <p role="status">이미지를 불러오는 중...</p>}
        {model.images.length > 0 && (
          <div className="community-attachment-previews">
            {model.images.map((src, i) => (
              <button
                type="button"
                className="secondary"
                key={i}
                disabled={busy}
                onClick={() =>
                  setModel({
                    ...model,
                    images: model.images.filter((_, index) => index !== i),
                  })
                }
              >
                <img src={src} alt={`선택 이미지 ${i + 1} 삭제`} width={64} /> ×
              </button>
            ))}
          </div>
        )}

        {!server && (
          <input
            aria-label={isEdit ? "수정 태그" : "태그"}
            placeholder="태그 (쉼표로 구분)"
            value={model.tags}
            maxLength={600}
            onChange={(e) =>
              setModel({
                ...model,
                tags: e.target.value,
              })
            }
          />
        )}
      </>
    );
  }

  return (
    <section className="community-page">
      <header className="community-hero">
        <div>
          <h1>커뮤니티</h1>
          <p>구독 절약 팁과 후기를 나누고 함께할 파티를 찾아보세요.</p>
        </div>

        <button
          type="button"
          className="community-write"
          aria-expanded={composing && !selected}
          disabled={postList.error?.code === "API_NOT_AVAILABLE"}
          onClick={() => {
            back();
            setComposing(!composing);
          }}
        >
          <span aria-hidden="true">＋</span> 글쓰기
        </button>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {postList.error && (
        <div>
          <p className="error" role="alert">
            {postList.error.message}
          </p>
          {postList.error.code !== "API_NOT_AVAILABLE" && (
            <button
              className="secondary"
              onClick={() => {
                setPostList({ loading: true, error: null });
                setListVersion((version) => version + 1);
              }}
            >
              다시 불러오기
            </button>
          )}
        </div>
      )}
      {postList.loading && (
        <p className="muted" role="status">
          게시글을 불러오는 중...
        </p>
      )}

      {selected ? (
        <div className="panel community-detail">
          <button type="button" className="secondary" disabled={busy} onClick={back}>
            ← 목록으로
          </button>

          {edit ? (
            <form className="post-form" onSubmit={saveEdit}>
              <input
                aria-label="수정 제목"
                required
                maxLength={server ? 200 : 120}
                value={edit.title}
                onChange={(e) =>
                  setEdit({
                    ...edit,
                    title: e.target.value,
                  })
                }
              />

              {server ? (
                <label>
                  게시판
                  <select
                    value={edit.board}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        board: e.target.value,
                        currentMembers: edit.currentMembers ?? 1,
                        maxMembers: edit.maxMembers ?? 4,
                      })
                    }
                  >
                    {Object.entries(boards).map(([board, label]) => (
                      <option key={board} value={board}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <input
                  aria-label="수정 카테고리"
                  required
                  maxLength={40}
                  value={edit.category}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      category: e.target.value,
                    })
                  }
                />
              )}

              <textarea
                aria-label="수정 내용"
                required
                maxLength={5000}
                value={edit.content}
                onChange={(e) =>
                  setEdit({
                    ...edit,
                    content: e.target.value,
                  })
                }
              />

              {mediaInputs(edit, setEdit, true)}
              {server && edit.board === "PARTY" && (
                <PartyFields model={edit} onChange={setEdit} editing />
              )}

              <button className="primary" disabled={busy || readingImages}>
                수정 저장
              </button>

              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setEdit(null)}
              >
                취소
              </button>
            </form>
          ) : (
            <h2>{selected.title}</h2>
          )}

          <p className="community-detail-meta">
            <span className="community-category" data-category={selected.category}>
              {selected.category}
            </span>
            <span>{selected.authorId}</span>
            <span>조회 {selected.viewCount || 0}회</span>
            {selected.updatedAt && <span>수정 {selected.updatedAt.slice(0, 10)}</span>}
          </p>

          <FormattedPostContent content={selected.content} />

          {imagesFor(selected)
            .filter(isPostImage)
            .map((src, i) => (
              <img
                key={i}
                src={src}
                alt={`첨부 이미지 ${i + 1}`}
                className="community-detail-image"
              />
            ))}

          {(selected.tags || []).map((tag, i) => (
            <span className="muted" key={i}>
              {" "}
              #{tag}{" "}
            </span>
          ))}

          <div className="actions">
            {!server && (
              <>
                <button
                  className="secondary"
                  disabled={busy || loading}
                  onClick={like}
                  aria-pressed={Boolean(likes.liked)}
                >
                  {likes.liked ? "♥" : "♡"} 좋아요 {likes.likes}
                </button>

                <button className="secondary" disabled={busy || loading} onClick={report}>
                  신고
                </button>
              </>
            )}

            {(server ? selected.mine : selected.authorId === user) && (
              <>
                <button
                  className="secondary"
                  disabled={busy || loading}
                  onClick={() =>
                    setEdit({
                      ...(server && { ...selected }),
                      title: selected.title,
                      category: selected.category,
                      content: selected.content,
                      images: imagesFor(selected),
                      tags: (selected.tags || []).join(", "),
                    })
                  }
                >
                  수정
                </button>

                <button className="danger" disabled={busy || loading} onClick={remove}>
                  삭제
                </button>
              </>
            )}
          </div>

          {server && selected.board === "PARTY" && (
            <section>
              <h3>{selected.serviceName} 파티</h3>
              <p>
                {selected.recruitStatus === "CLOSED" ? "모집 완료" : "모집 중"} ·{" "}
                {selected.currentMembers}/{selected.maxMembers}명 · 월{" "}
                {formatWon(selected.pricePerMember)}/인
                {selected.settlementDay && ` · 매월 ${selected.settlementDay}일 정산`}
              </p>
              {!selected.mine && (
                <div className="actions">
                  {selected.myPartyStatus && (
                    <span>
                      {
                        { REQUESTED: "승인 대기", ACCEPTED: "참여 중", REJECTED: "요청 거절" }[
                          selected.myPartyStatus
                        ]
                      }
                    </span>
                  )}
                  <button
                    className="secondary"
                    disabled={
                      busy ||
                      loading ||
                      selected.myPartyStatus === "REJECTED" ||
                      (!selected.myPartyStatus && selected.recruitStatus === "CLOSED")
                    }
                    onClick={() =>
                      act(async () => {
                        setSelected(
                          await communityApi.changeParty(
                            selected,
                            selected.myPartyStatus && selected.myPartyStatus !== "REJECTED"
                              ? "DELETE"
                              : "POST",
                          ),
                        );
                        await load();
                      })
                    }
                  >
                    {selected.myPartyStatus === "ACCEPTED"
                      ? "파티 나가기"
                      : selected.myPartyStatus === "REQUESTED"
                        ? "요청 취소"
                        : "참여 요청"}
                  </button>
                </div>
              )}
              {selected.mine &&
                partyRequests.map((request) => (
                  <div className="item" key={request.requestId}>
                    <b>{request.memberName}</b>
                    {request.status === "REQUESTED" ? (
                      ["ACCEPTED", "REJECTED"].map((status) => (
                        <button
                          key={status}
                          className="secondary small"
                          disabled={busy || loading}
                          onClick={() =>
                            act(async () => {
                              const updated = await communityApi.decidePartyRequest(
                                selected,
                                request.requestId,
                                status,
                              );
                              setPartyRequests((rows) =>
                                rows.map((row) =>
                                  row.requestId === request.requestId ? updated : row,
                                ),
                              );
                              setSelected(await communityApi.getPost(selected.id));
                              await load();
                            })
                          }
                        >
                          {status === "ACCEPTED" ? "수락" : "거절"}
                        </button>
                      ))
                    ) : (
                      <span>{request.status === "ACCEPTED" ? "수락" : "거절"}</span>
                    )}
                  </div>
                ))}
            </section>
          )}
          <h3>댓글</h3>

          {loading && <p>불러오는 중...</p>}

          {comments.map((c) => (
            <div className="item" key={c.id}>
              <b>{c.authorId}</b>
              <span>{c.content}</span>

              {c.updatedAt && <small className="muted">수정 {c.updatedAt.slice(0, 10)}</small>}

              {(server ? c.mine : c.authorId === user) && (
                <>
                  {!server && (
                    <button
                      className="secondary small"
                      disabled={busy}
                      onClick={() => changeComment(c)}
                    >
                      수정
                    </button>
                  )}

                  <button className="danger small" disabled={busy} onClick={() => deleteComment(c)}>
                    삭제
                  </button>
                </>
              )}
            </div>
          ))}

          <form className="comment-form" onSubmit={addComment}>
            <input
              value={comment}
              required
              maxLength={server ? 1000 : 2000}
              onChange={(e) => setComment(e.target.value)}
              placeholder="댓글 입력"
            />

            <button className="primary" disabled={busy || loading}>
              등록
            </button>
          </form>
        </div>
      ) : (
        <>
          {composing && (
            <div className="panel community-composer">
              <h2>새 게시글 작성</h2>

              <form onSubmit={create} className="post-form">
                <input
                  required
                  maxLength={server ? 200 : 120}
                  placeholder="제목"
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      title: e.target.value,
                    })
                  }
                />

                {server ? (
                  <label>
                    게시판
                    <select
                      value={draft.board}
                      onChange={(e) => setDraft({ ...draft, board: e.target.value })}
                    >
                      {Object.entries(boards).map(([board, label]) => (
                        <option key={board} value={board}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        category: e.target.value,
                      })
                    }
                  >
                    {[...new Set([draft.category, ...categories])].map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                )}
                {server && draft.board === "PARTY" && (
                  <PartyFields model={draft} onChange={setDraft} />
                )}

                <FormattingToolbar onFormat={formatText} />

                <textarea
                  ref={composeInput}
                  required
                  maxLength={5000}
                  placeholder="내용을 입력하세요"
                  rows={4}
                  value={draft.content}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      content: e.target.value,
                    })
                  }
                />

                <details className="post-preview">
                  <summary>본문 미리보기</summary>
                  <FormattedPostContent content={draft.content} />
                </details>

                {mediaInputs(draft, setDraft, false)}

                <div className="actions">
                  <button className="primary" disabled={busy || readingImages}>
                    글 작성
                  </button>

                  {!server && (
                    <>
                      <button
                        type="button"
                        className="secondary"
                        disabled={busy}
                        onClick={saveDraft}
                      >
                        임시저장
                      </button>

                      <button
                        type="button"
                        className="secondary"
                        disabled={busy}
                        onClick={restoreDraft}
                      >
                        임시글 불러오기
                      </button>

                      <button
                        type="button"
                        className="secondary"
                        disabled={busy}
                        onClick={deleteDraft}
                      >
                        임시글 삭제
                      </button>
                    </>
                  )}
                </div>
              </form>
            </div>
          )}

          <section className="community-list" aria-label="게시글">
            <div className="community-controls">
              <div className="community-feed-title">
                <h2>게시글</h2>
                {!postList.error && !postList.loading && (
                  <span aria-live="polite">총 {filtered.length.toLocaleString("ko-KR")}개</span>
                )}
              </div>
              <input
                type="search"
                aria-label="게시글 검색"
                placeholder="게시글 검색"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              <div className="community-filters" role="group" aria-label="게시글 카테고리">
                {[
                  ...new Set([
                    "전체",
                    ...(server ? Object.values(boards) : categories),
                    filter,
                    ...posts.map((p) => p.category).filter(Boolean),
                  ]),
                ].map((category) => (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={filter === category}
                    onClick={() => {
                      setFilter(category);
                      setPage(1);
                    }}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            <div className="community-feed">
              {filtered.slice((page - 1) * 10, page * 10).map((post) => {
                const thumbnail = imagesFor(post).find(isPostImage);
                const date = post.createdAt?.slice(0, 10);
                return (
                  <button
                    type="button"
                    className="community-card"
                    key={post.id}
                    onClick={() => open(post)}
                  >
                    <span className="community-card-heading">
                      <span className="community-category" data-category={post.category}>
                        {post.category}
                      </span>
                      <span className="community-card-arrow" aria-hidden="true">
                        ↗
                      </span>
                    </span>
                    <span className="community-card-content">
                      <span className="community-card-text">
                        <strong className="community-card-title">{post.title}</strong>
                        <PostExcerpt content={post.content ?? ""} />
                      </span>
                      {thumbnail && <img className="community-card-image" src={thumbnail} alt="" />}
                    </span>
                    <span className="community-card-meta">
                      <span className="community-author">
                        <span className="community-avatar" aria-hidden="true">
                          {Array.from(post.authorId || "")[0] || "·"}
                        </span>
                        {post.authorId}
                      </span>
                      <span>
                        {date && <time dateTime={date}>{date}</time>}
                        <span>조회 {post.viewCount || 0}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {pages > 1 && (
              <nav className="community-pagination" aria-label="게시글 페이지">
                <button
                  type="button"
                  className="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  이전
                </button>
                <span>
                  {page} / {pages}
                </span>
                <button
                  type="button"
                  className="secondary"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  다음
                </button>
              </nav>
            )}

            {!postList.error && !postList.loading && !filtered.length && (
              <p className="community-empty">
                {posts.length ? "검색 결과가 없습니다." : "아직 게시글이 없습니다."}
              </p>
            )}
          </section>
        </>
      )}
    </section>
  );
}

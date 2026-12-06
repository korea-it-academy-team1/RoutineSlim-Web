import { getApiConfig } from "../../../shared/api/apiConfig";
import * as communityApi from "../api/communityApi";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useState } from "react";
import { Status } from "../../../shared/components/PagePrimitives";
import { dateText } from "../../../shared/lib/format";
import { PostExcerpt } from "../components/PostContent";
import "./communityPage.css";

export default function CommunityActivityPage({ navigate }) {
  const server = getApiConfig().mode === "server-dev";
  const resource = useApiResource(communityApi.getActivityPath(), { live: true }),
    [tab, setTab] = useState("posts"),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const data = resource.data ?? {};
  const activityTypes = [
    ["posts", "작성한 글"],
    ["comments", server ? "댓글 단 글" : "작성한 댓글"],
    server ? ["joined", "참여 파티"] : ["likes", "좋아요한 글"],
  ];
  const currentLabel = activityTypes.find(([key]) => key === tab)?.[1];
  const term = search.trim().toLowerCase();
  const rows = (data[tab] ?? []).filter((item) =>
    [item.title, item.content].join(" ").toLowerCase().includes(term),
  );
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const currentPage = Math.min(page, pages);

  async function remove(item) {
    if (!confirm(tab === "comments" ? "이 댓글을 삭제할까요?" : "이 게시글을 삭제할까요?")) return;
    await resource.run(async () => {
      await communityApi.deleteActivity(tab, item);
      await resource.reload();
      setPage(1);
    });
  }

  async function unlike(item) {
    await resource.run(async () => {
      await communityApi.togglePostLike(item);
      await resource.reload();
      setPage(1);
    });
  }

  return (
    <section className="community-page activity-page">
      <header className="community-hero activity-hero">
        <div>
          <h1>내 활동</h1>
          <p>작성한 글과 댓글, 참여한 파티를 확인하세요.</p>
        </div>
        <button type="button" className="community-write" onClick={() => navigate("community")}>
          커뮤니티로 <span aria-hidden="true">↗</span>
        </button>
      </header>
      <Status resource={resource} />
      {resource.data && (
        <>
          <div className="activity-sections" role="group" aria-label="활동 유형">
            {activityTypes.map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={tab === key}
                onClick={() => {
                  setTab(key);
                  setSearch("");
                  setPage(1);
                }}
              >
                <span>{label}</span>
                <strong>{(data[key]?.length ?? 0).toLocaleString("ko-KR")}</strong>
              </button>
            ))}
          </div>
          <section className="activity-content" aria-label={currentLabel}>
            <div className="community-controls">
              <div className="community-feed-title">
                <h2>{currentLabel}</h2>
                {term && <span aria-live="polite">검색 결과 {rows.length}개</span>}
              </div>
              <input
                type="search"
                aria-label="내 활동 검색"
                placeholder="내 활동 검색"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="activity-feed">
              {rows.slice((currentPage - 1) * 10, currentPage * 10).map((item) => (
                <article className="activity-item" key={item.id}>
                  <div className="activity-item-content">
                    <div className="activity-item-meta">
                      {item.category && (
                        <span className="community-category" data-category={item.category}>
                          {item.category}
                        </span>
                      )}
                      {item.createdAt && (
                        <time dateTime={item.createdAt}>{dateText(item.createdAt)}</time>
                      )}
                    </div>
                    <h3>{item.title}</h3>
                    {item.content && <PostExcerpt content={item.content} />}
                  </div>
                  <div className="activity-item-actions">
                    <button
                      type="button"
                      className="secondary small"
                      onClick={() => navigate("community", item.postId || item.id)}
                    >
                      글 보기
                    </button>
                    {tab === "likes" ? (
                      <button
                        type="button"
                        className="secondary small"
                        disabled={resource.busy}
                        onClick={() => unlike(item)}
                      >
                        좋아요 취소
                      </button>
                    ) : (
                      (!server || tab === "posts") && (
                        <button
                          type="button"
                          className="danger small"
                          disabled={resource.busy}
                          onClick={() => remove(item)}
                        >
                          삭제
                        </button>
                      )
                    )}
                  </div>
                </article>
              ))}
            </div>
            {!rows.length && (
              <p className="community-empty">
                {term ? "검색 결과가 없습니다." : "표시할 활동이 없습니다."}
              </p>
            )}
            {pages > 1 && (
              <nav className="community-pagination" aria-label="내 활동 페이지">
                <button
                  type="button"
                  className="secondary small"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  이전
                </button>
                <span>
                  {currentPage} / {pages}
                </span>
                <button
                  type="button"
                  className="secondary small"
                  disabled={currentPage >= pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  다음
                </button>
              </nav>
            )}
          </section>
        </>
      )}
    </section>
  );
}

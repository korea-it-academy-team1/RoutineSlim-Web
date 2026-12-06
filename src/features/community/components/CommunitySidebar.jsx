import React, { useEffect } from "react";
import { useApiResource } from "../../../shared/hooks/useApiResource";

export default function CommunitySidebar() {
  const { data, error, reload } = useApiResource("/api/v1/community/posts");
  useEffect(() => {
    const refresh = () => reload().catch(() => {});
    window.addEventListener("routineslim:community", refresh);
    return () => window.removeEventListener("routineslim:community", refresh);
  }, [reload]);

  const tags = new Map();
  for (const post of data ?? []) {
    for (const tag of post.tags || []) tags.set(tag, (tags.get(tag) ?? 0) + 1);
  }
  if (!tags.size || error) return null;

  return (
    <aside className="overview-rail" aria-label="커뮤니티 태그">
      <section className="panel">
        <h2>인기 태그</h2>
        <div className="tag-cloud">
          {[...tags]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 12)
            .map(([tag, count]) => (
              <button
                key={tag}
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("routineslim:community-search", { detail: tag }),
                  )
                }
              >
                #{tag} <small>{count}</small>
              </button>
            ))}
        </div>
      </section>
    </aside>
  );
}

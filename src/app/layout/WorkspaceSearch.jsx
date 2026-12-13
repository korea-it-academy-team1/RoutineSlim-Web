import React, { useState } from "react";
import { Empty, Field, Modal } from "../../shared/components/PagePrimitives";
import { searchWorkspace } from "../navigation";
import NavigationIcon from "./NavigationIcon";

export default function WorkspaceSearch({ groups, onClose, onNavigate }) {
  const [query, setQuery] = useState("");
  const matches = searchWorkspace(groups, query);
  function submit(event) {
    event.preventDefault();
    const first = matches[0]?.items[0];
    if (first) onNavigate(first.key);
  }
  return (
    <Modal title="화면 찾기" onClose={onClose}>
      <form className="feature-form workspace-search" onSubmit={submit}>
        <Field label="화면 이름 또는 기능">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="예: 영수증, 공지사항, 결제 내역"
          />
        </Field>
        <div className="workspace-search-results">
          {matches.length ? (
            matches.map(({ label, items }) => (
              <section key={label} aria-label={label}>
                <h3>{label}</h3>
                {items.map((item) => (
                  <button type="button" key={item.key} onClick={() => onNavigate(item.key)}>
                    <NavigationIcon name={item.icon} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </section>
            ))
          ) : (
            <Empty>일치하는 화면을 찾지 못했습니다.</Empty>
          )}
        </div>
      </form>
    </Modal>
  );
}

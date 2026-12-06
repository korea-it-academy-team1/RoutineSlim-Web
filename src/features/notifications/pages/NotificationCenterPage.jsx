import { getApiConfig } from "../../../shared/api/apiConfig";
import * as notificationsApi from "../api/notificationsApi";
import { useApiResource } from "../../../shared/hooks/useApiResource";
import React, { useState } from "react";

import { Heading, Status, Empty, Tabs } from "../../../shared/components/PagePrimitives";
import { dateText } from "../../../shared/lib/format";
export default function NotificationCenterPage({ navigate }) {
  const resource = useApiResource(notificationsApi.getNotificationsPath()),
    [tab, setTab] = useState("all");
  const items = resource.data || [],
    unread = items.filter((x) => !x.read).length;
  const visibleItems = tab === "all" ? items : items.filter((item) => !item.read);
  function update(action) {
    return resource.run(async () => {
      const result = await action();
      const updated = Array.isArray(result) ? result : await resource.reload();
      if (Array.isArray(result)) resource.setData(result);
      window.dispatchEvent(
        new CustomEvent("routineslim:notifications", {
          detail: { unread: updated.filter((item) => !item.read).length },
        }),
      );
    });
  }
  return (
    <section className="feature-page">
      <Heading
        title="알림센터"
        description={
          getApiConfig().mode === "server-dev"
            ? "서버의 구독·예산으로 결제·무료체험 예정 알림을 계산합니다. 읽음·삭제 표시는 이 브라우저에 저장됩니다."
            : "결제 예정·무료체험 종료·댓글·문의 답변을 한곳에서 확인하세요."
        }
      >
        <button
          className="secondary"
          disabled={resource.busy || !unread}
          onClick={() => update(notificationsApi.markAllRead)}
        >
          모두 읽음
        </button>
      </Heading>
      <Status resource={resource} />
      <section className="panel">
        <Tabs
          values={[
            ["all", "전체"],
            ["unread", `읽지 않음 ${unread}`],
          ]}
          value={tab}
          onChange={setTab}
        />
        {visibleItems.map((x) => (
          <article
            className={"feature-row feature-notification " + (!x.read ? "unread" : "")}
            key={x.id}
          >
            <span className="feature-notification-dot" />
            <div className="feature-grow">
              <b>{x.title}</b>
              <p>{x.content}</p>
              <small className="muted">{dateText(x.createdAt)}</small>
            </div>
            <div className="feature-actions">
              <button
                className="secondary small"
                disabled={resource.busy}
                onClick={async () => {
                  if (x.read || (await update(() => notificationsApi.markRead(x)))) {
                    navigate(x.page || "dashboard", x.reference || null);
                  }
                }}
              >
                확인
              </button>
              {!x.read && (
                <button
                  className="secondary small"
                  disabled={resource.busy}
                  onClick={() => update(() => notificationsApi.markRead(x))}
                >
                  읽음
                </button>
              )}
              <button
                className="danger small"
                disabled={resource.busy}
                onClick={() => update(() => notificationsApi.deleteNotification(x))}
              >
                삭제
              </button>
            </div>
          </article>
        ))}
        {!visibleItems.length && !resource.loading && !resource.error && (
          <Empty>새 알림이 없습니다.</Empty>
        )}
        <p className="muted">
          앱을 열어 확인할 때 결제·무료체험·예산 알림을 갱신합니다. 문자나 원격 푸시는 발송하지
          않습니다.
        </p>
      </section>
    </section>
  );
}

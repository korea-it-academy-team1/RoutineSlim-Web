import { profilePath } from "../../features/account/api/accountApi";
import { useApiResource } from "../../shared/hooks/useApiResource";
import React, { useEffect, useState } from "react";
import { workspaceGroups } from "../navigation";
import NavigationIcon from "./NavigationIcon";
import { getApiConfig } from "../../shared/api/apiConfig";
import CommunitySidebar from "../../features/community/components/CommunitySidebar";
import SpendingSummaryPanel from "./SpendingSummaryPanel";
import BrandLogo from "../../shared/components/BrandLogo";
import { Modal } from "../../shared/components/PagePrimitives";
import WorkspaceSearch from "./WorkspaceSearch";

function WorkspaceMenu({ groups, currentKey, onNavigate }) {
  return (
    <nav className="workspace-menu" aria-label="메인 메뉴">
      {groups.map(({ label, items }) => (
        <div className="menu-group" key={label} role="group" aria-label={label}>
          <div className="side-section-label" aria-hidden="true">
            {label}
          </div>
          {items.map(({ key, label, icon }) => (
            <button
              type="button"
              key={key}
              aria-current={currentKey === key ? "page" : undefined}
              onClick={() => onNavigate(key)}
            >
              <NavigationIcon name={icon} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

export default function AppLayout({
  page,
  setPage,
  onLogout,
  children,
  admin = false,
  unread = 0,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [dashboardRail, setDashboardRail] = useState(null);
  const { data: profile, reload: reloadProfile } = useApiResource(profilePath);
  const name = typeof profile?.displayName === "string" ? profile.displayName.trim() : "";
  useEffect(() => {
    const refresh = () => reloadProfile({ background: true }).catch(() => {});
    window.addEventListener("routineslim:profile", refresh);
    return () => window.removeEventListener("routineslim:profile", refresh);
  }, [reloadProfile]);
  useEffect(() => {
    function openSearch(event) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      setSearchOpen(true);
    }
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, []);
  const groups = workspaceGroups.map(({ label, items }) => ({
    label,
    items: admin ? items : items.filter((item) => item.key !== "admin"),
  }));
  const menuGroups = groups.map(({ label, items }) => ({
    label,
    items: items.filter((item) => item.key !== "notifications"),
  }));
  const currentKey = page === "subscription-detail" ? "subscriptions" : page;
  const group = groups.find(({ items }) => items.some(({ key }) => key === currentKey));
  const current =
    page === "subscription-detail"
      ? "구독 상세"
      : (group?.items.find(({ key }) => key === page)?.label ?? "관리자 대시보드");
  const rail =
    page === "dashboard" ? (
      <SpendingSummaryPanel navigate={navigate}>
        <div className="dashboard-savings-dock" ref={setDashboardRail} />
      </SpendingSummaryPanel>
    ) : page === "community" && getApiConfig().mode === "original" ? (
      <CommunitySidebar />
    ) : null;

  function navigate(...destination) {
    setMenuOpen(false);
    setSearchOpen(false);
    setPage(...destination);
  }

  return (
    <div className="layout workspace-layout">
      <a
        className="workspace-skip"
        href="#workspace-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("workspace-content")?.focus();
        }}
      >
        본문 바로가기
      </a>
      <aside className="sidebar">
        <div className="sidebar-header">
          <button
            className="logo"
            onClick={() => navigate("dashboard")}
            aria-label="루틴슬림 대시보드"
          >
            <BrandLogo />
          </button>
        </div>
        <WorkspaceMenu groups={menuGroups} currentKey={currentKey} onNavigate={navigate} />
      </aside>
      <main className="content">
        <header className="topbar">
          <div className="workspace-location">
            <button
              type="button"
              className="workspace-mobile-menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              메뉴
            </button>
            <div className="workspace-location-text">
              {group && <span className="workspace-group-name">{group.label}</span>}
              <span className="current-page">{current}</span>
            </div>
          </div>
          <div className="top-actions">
            <button
              type="button"
              aria-label="화면 찾기"
              aria-haspopup="dialog"
              className="workspace-search-trigger"
              onClick={() => setSearchOpen(true)}
            >
              <NavigationIcon name="search" />
              <span>화면 찾기</span>
              <kbd aria-hidden="true">Ctrl K</kbd>
            </button>
            <button
              type="button"
              className="top-icon"
              onClick={() => navigate("notifications")}
              aria-label="알림센터"
              aria-current={page === "notifications" ? "page" : undefined}
            >
              <NavigationIcon name="bell" size={17} />
              {unread > 0 && (
                <span className="feature-unread-badge">{unread > 99 ? "99+" : unread}</span>
              )}
            </button>
            {name && (
              <button
                type="button"
                className="top-member"
                aria-label={`${name} 님 계정 정보`}
                title={`${name} 님`}
                onClick={() => navigate("profile")}
              >
                <span className="workspace-member-name">{name} 님</span>
              </button>
            )}
            <button type="button" className="logout-top" onClick={onLogout}>
              로그아웃
            </button>
          </div>
        </header>
        <div className="main-body workspace-body">
          <div id="workspace-content" className="workspace-main" tabIndex={-1}>
            {typeof children === "function" ? children(dashboardRail) : children}
          </div>
          {rail}
        </div>
      </main>
      {menuOpen && (
        <Modal title="메뉴" onClose={() => setMenuOpen(false)}>
          <div className="workspace-menu-dialog">
            <WorkspaceMenu groups={menuGroups} currentKey={currentKey} onNavigate={navigate} />
          </div>
        </Modal>
      )}
      {searchOpen && (
        <WorkspaceSearch
          groups={groups}
          onClose={() => setSearchOpen(false)}
          onNavigate={navigate}
        />
      )}
    </div>
  );
}

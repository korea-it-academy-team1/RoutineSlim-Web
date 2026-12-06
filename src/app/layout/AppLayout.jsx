import { profilePath } from "../../features/account/api/accountApi";
import { useApiResource } from "../../shared/hooks/useApiResource";
import React, { useEffect, useState } from "react";
import { navigation } from "../navigation";
import NavigationIcon from "./NavigationIcon";
import { getApiConfig } from "../../shared/api/apiConfig";
import CommunitySidebar from "../../features/community/components/CommunitySidebar";
import SpendingSummaryPanel from "./SpendingSummaryPanel";
import BrandLogo from "../../shared/components/BrandLogo";

const menuGroups = [
  ["구독", ["dashboard", "subscriptions", "calendar", "trials", "receipt-scan"]],
  [
    "지출과 절약",
    [
      "payments",
      "insights",
      "monthly",
      "budget",
      "savings",
      "cancellation-report",
      "comparison",
      "goals",
    ],
  ],
  ["커뮤니티", ["community", "activity"]],
  ["계정과 도움말", ["profile", "reminder-settings", "support", "about", "admin"]],
];
const menuItems = new Map(navigation.map((item) => [item.key, item]));

export default function AppLayout({
  page,
  setPage,
  onLogout,
  children,
  admin = false,
  unread = 0,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dashboardRail, setDashboardRail] = useState(null);
  const { data: profile, reload: reloadProfile } = useApiResource(profilePath);
  const name = typeof profile?.displayName === "string" ? profile.displayName.trim() : "";
  useEffect(() => {
    const refresh = () => reloadProfile({ background: true }).catch(() => {});
    window.addEventListener("routineslim:profile", refresh);
    return () => window.removeEventListener("routineslim:profile", refresh);
  }, [reloadProfile]);
  const current =
    menuItems.get(page)?.label ?? (page === "subscription-detail" ? "구독 상세" : "대시보드");
  const rail =
    page === "dashboard" || page === "insights" ? (
      <SpendingSummaryPanel page={page} navigate={navigate}>
        {page === "dashboard" && <div ref={setDashboardRail} />}
      </SpendingSummaryPanel>
    ) : page === "community" && getApiConfig().mode === "original" ? (
      <CommunitySidebar />
    ) : null;

  function navigate(key) {
    setMenuOpen(false);
    setPage(key);
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <button
            className="logo"
            onClick={() => navigate("dashboard")}
            aria-label="루틴슬림 대시보드"
          >
            <BrandLogo />
          </button>
          <button
            type="button"
            className="sidebar-toggle secondary small"
            aria-controls="workspace-menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? "메뉴 닫기" : "메뉴"}
          </button>
        </div>
        <nav
          id="workspace-menu"
          className={menuOpen ? "workspace-menu is-open" : "workspace-menu"}
          aria-label="메인 메뉴"
        >
          {menuGroups.map(([label, keys]) => (
            <div className="menu-group" key={label} role="group" aria-label={label}>
              <div className="side-section-label" aria-hidden="true">
                {label}
              </div>
              {keys
                .filter((key) => key !== "admin" || admin)
                .map((key) => {
                  const item = menuItems.get(key);
                  return (
                    <button
                      type="button"
                      key={key}
                      className={page === key ? "active" : ""}
                      aria-current={page === key ? "page" : undefined}
                      onClick={() => navigate(key)}
                    >
                      <NavigationIcon name={item.icon} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>
      </aside>
      <main className="content">
        <header className="topbar">
          <span className="current-page">{current}</span>
          <div className="top-actions">
            <button
              type="button"
              className="top-icon"
              onClick={() => navigate("notifications")}
              aria-label="알림센터"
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
                {name} 님
              </button>
            )}
            <button type="button" className="logout-top" onClick={onLogout}>
              로그아웃
            </button>
          </div>
        </header>
        <div className="main-body workspace-body">
          <div className="workspace-main">
            {typeof children === "function" ? children(dashboardRail) : children}
          </div>
          {rail}
        </div>
      </main>
    </div>
  );
}

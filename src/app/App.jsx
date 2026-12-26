import CancellationReportPage from "../features/reports/pages/CancellationReportPage";
import { routeKeys, currentRoute } from "./navigation";
import { isSocialCallback } from "../features/auth/social/socialLogin";
import ReceiptScanPage from "../features/receipts/pages/ReceiptScanPage";
import LoginPage from "../features/auth/pages/LoginPage";
import DashboardPage from "../features/dashboard/pages/DashboardPage";
import SubscriptionsPage from "../features/subscriptions/pages/SubscriptionsPage";
import FreeTrialsPage from "../features/subscriptions/pages/FreeTrialsPage";
import SubscriptionComparisonPage from "../features/subscriptions/pages/SubscriptionComparisonPage";
import SubscriptionDetailPage from "../features/subscriptions/pages/SubscriptionDetailPage";
import PaymentHistoryPage from "../features/payments/pages/PaymentHistoryPage";
import PaymentCalendarPage from "../features/payments/pages/PaymentCalendarPage";
import CommunityPage from "../features/community/pages/CommunityPage";
import CommunityActivityPage from "../features/community/pages/CommunityActivityPage";
import SavingsAnalysisPage from "../features/savings/pages/SavingsAnalysisPage";
import BudgetPage from "../features/savings/pages/BudgetPage";
import SavingsGoalPage from "../features/savings/pages/SavingsGoalPage";
import ProfilePage from "../features/account/pages/ProfilePage";
import SpendingByCategoryPage from "../features/reports/pages/SpendingByCategoryPage";
import MonthlyReportPage from "../features/reports/pages/MonthlyReportPage";
import ReminderSettingsPage from "../features/notifications/pages/ReminderSettingsPage";
import NotificationCenterPage from "../features/notifications/pages/NotificationCenterPage";
import SupportCenterPage from "../features/support/pages/SupportCenterPage";
import AboutPage from "../features/support/pages/AboutPage";
import AdminPage from "../features/admin/pages/AdminPage";
import * as authApi from "../features/auth/api/authApi";
import * as adminApi from "../features/admin/api/adminApi";
import * as notificationsApi from "../features/notifications/api/notificationsApi";
import React, { useEffect, useRef, useState } from "react";

import AppLayout from "./layout/AppLayout";
import BrandLogo from "../shared/components/BrandLogo";
const publicPages = new Set(["login", "about", "support"]);
export default function App() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [route, setRoute] = useState(currentRoute),
    [admin, setAdmin] = useState(false),
    [checkingAdmin, setCheckingAdmin] = useState(false),
    [unread, setUnread] = useState(0);
  const returnAfterLogin = useRef(null);
  function navigate(key, id = null) {
    if (!routeKeys.has(key)) key = "dashboard";
    setRoute({ key, id });
    const hash = key + (id ? "/" + encodeURIComponent(id) : "");
    if (window.location.hash.slice(1) !== hash) window.location.hash = hash;
  }
  useEffect(() => {
    let active = true;
    if (isSocialCallback()) {
      setRoute({ key: "login", id: null });
      setUser(null);
      setLoading(false);
    } else {
      authApi
        .getSession()
        .then((v) => {
          if (active) setUser(v.id);
        })
        .catch(() => {
          if (active) setUser(null);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    function changed() {
      setRoute(currentRoute());
    }
    function expired() {
      const destination = currentRoute();
      setUser(null);
      if (publicPages.has(destination.key)) return;
      returnAfterLogin.current = destination;
      navigate("login");
    }
    window.addEventListener("hashchange", changed);
    window.addEventListener("routineslim:unauthorized", expired);
    return () => {
      active = false;
      window.removeEventListener("hashchange", changed);
      window.removeEventListener("routineslim:unauthorized", expired);
    };
  }, []);
  useEffect(() => {
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  }, [route.key, route.id]);
  useEffect(() => {
    let active = true;
    setAdmin(false);
    if (!user) return;
    setCheckingAdmin(true);
    adminApi
      .getModerationAccess()
      .then((v) => {
        if (active) setAdmin(v.admin);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [user]);
  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }
    let active = true;
    let version = 0;
    async function update() {
      const current = ++version;
      try {
        const items = await notificationsApi.getNotifications();
        if (active && current === version) setUnread(items.filter((item) => !item.read).length);
      } catch {
        // Keep the last count when a background refresh fails.
      }
    }
    function notificationsChanged(event) {
      if (Number.isInteger(event.detail?.unread)) {
        version++;
        setUnread(event.detail.unread);
      } else {
        update();
      }
    }
    update();
    const timer = setInterval(update, 60000);
    window.addEventListener("routineslim:notifications", notificationsChanged);
    window.addEventListener("routineslim:subscriptions", update);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("routineslim:notifications", notificationsChanged);
      window.removeEventListener("routineslim:subscriptions", update);
    };
  }, [user]);
  async function logout() {
    try {
      await authApi.logout();
      returnAfterLogin.current = null;
      setUser(null);
      setAdmin(false);
      navigate("login");
    } catch (e) {
      alert(e.message);
    }
  }
  if (loading) return <div className="loading">RoutineSlim 불러오는 중...</div>;
  if (!user) {
    if (route.key === "about" || route.key === "support")
      return (
        <div className="public-site">
          <header className="public-site-header">
            <BrandLogo />
            <nav>
              <button className="secondary" onClick={() => navigate("about")}>
                서비스 소개
              </button>
              <button className="secondary" onClick={() => navigate("support")}>
                고객센터
              </button>
              <button className="primary" onClick={() => navigate("login")}>
                로그인
              </button>
            </nav>
          </header>
          <main>
            {route.key === "about" ? (
              <AboutPage navigate={navigate} />
            ) : (
              <SupportCenterPage navigate={navigate} />
            )}
          </main>
        </div>
      );
    return (
      <LoginPage
        onLogin={(id) => {
          const destination =
            route.key === "login" && route.id === "support"
              ? route
              : returnAfterLogin.current || route;
          returnAfterLogin.current = null;
          setUser(id);
          if (destination.key === "login" && destination.id === "support")
            navigate("support", "chat");
          else if (publicPages.has(destination.key)) navigate("dashboard");
          else navigate(destination.key, destination.id);
        }}
        onAbout={() => navigate("about")}
        onSupport={() => navigate("support")}
      />
    );
  }
  const props = { navigate, user };
  const currentPage = route.key === "login" ? "dashboard" : route.key;
  let content;
  switch (currentPage) {
    case "receipt-scan":
      content = <ReceiptScanPage navigate={navigate} />;
      break;
    case "dashboard":
      content = (railSlot) => <DashboardPage {...props} savedId={route.id} railSlot={railSlot} />;
      break;
    case "subscriptions":
      content = (
        <SubscriptionsPage
          openNew={route.id === "new"}
          onDetails={(id) => navigate("subscription-detail", id)}
        />
      );
      break;
    case "payments":
      content = <PaymentHistoryPage key={route.id} initialMonth={route.id} />;
      break;
    case "community":
      content = <CommunityPage key={user} user={user} initialPostId={route.id} />;
      break;
    case "calendar":
      content = <PaymentCalendarPage key={route.id} initialDate={route.id} />;
      break;
    case "savings":
      content = <SavingsAnalysisPage user={user} />;
      break;
    case "budget":
      content = <BudgetPage user={user} />;
      break;
    case "profile":
      content = (
        <ProfilePage
          onDeleted={() => {
            setUser(null);
            navigate("login");
          }}
        />
      );
      break;
    case "insights":
      content = <SpendingByCategoryPage />;
      break;
    case "reminder-settings":
      content = <ReminderSettingsPage user={user} />;
      break;
    case "trials":
      content = <FreeTrialsPage />;
      break;
    case "monthly":
      content = <MonthlyReportPage navigate={navigate} />;
      break;
    case "cancellation-report":
      content = <CancellationReportPage navigate={navigate} />;
      break;
    case "comparison":
      content = <SubscriptionComparisonPage />;
      break;
    case "goals":
      content = <SavingsGoalPage navigate={navigate} />;
      break;
    case "activity":
      content = <CommunityActivityPage navigate={navigate} />;
      break;
    case "support":
      content = <SupportCenterPage key={route.id} {...props} initialChat={route.id === "chat"} />;
      break;
    case "notifications":
      content = <NotificationCenterPage navigate={navigate} />;
      break;
    case "subscription-detail":
      content = <SubscriptionDetailPage id={route.id} navigate={navigate} />;
      break;
    case "about":
      content = <AboutPage {...props} />;
      break;
    case "admin":
      content = checkingAdmin ? (
        <p>관리자 권한을 확인하는 중...</p>
      ) : admin ? (
        <AdminPage user={user} />
      ) : (
        <p className="error" role="alert">
          관리자만 사용할 수 있는 페이지입니다.
        </p>
      );
      break;
    default:
      content = <DashboardPage {...props} />;
  }
  return (
    <AppLayout
      unread={unread}
      admin={admin}
      page={currentPage}
      setPage={navigate}
      onLogout={logout}
    >
      {content}
    </AppLayout>
  );
}

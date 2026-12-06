import { getApiConfig } from "../../../shared/api/apiConfig";
import { isSocialProviderConfigured, loadGoogleIdentity } from "../social/oauthProviders";
import { beginSocialLogin, finishSocialLogin, isSocialCallback } from "../social/socialLogin";
import SignupForm from "../components/SignupForm";
import * as authApi from "../api/authApi";
import BrandLogo from "../../../shared/components/BrandLogo";
import { Modal } from "../../../shared/components/PagePrimitives";
import "../styles/login.css";
import React, { useEffect, useRef, useState } from "react";

export default function LoginPage({ onLogin, onAbout, onSupport }) {
  const server = getApiConfig().mode === "server-dev";
  const googleConfigured = server && isSocialProviderConfigured("GOOGLE");
  const [googleReady, setGoogleReady] = useState(false);
  const [googleError, setGoogleError] = useState("");
  useEffect(() => {
    if (!googleConfigured) return;
    let active = true;
    loadGoogleIdentity()
      .then(() => {
        if (active) setGoogleReady(true);
      })
      .catch((error) => {
        if (active) setGoogleError(error.message);
      });
    return () => {
      active = false;
    };
  }, [googleConfigured]);
  const socialProviders = [
    ["GOOGLE", "Google"],
    ["KAKAO", "카카오"],
    ["NAVER", "네이버"],
  ];
  const [showSignupForm, setShowSignupForm] = useState(false);
  const [recovery, setRecovery] = useState(null);
  const [notice, setNotice] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const callback = useRef(isSocialCallback());
  const callbackResult = useRef(null);
  useEffect(() => {
    if (!callback.current) return;
    let active = true;
    setBusy(true);
    (callbackResult.current ??= finishSocialLogin())
      .then((account) => {
        if (active) onLogin(account.id);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function handleSocialLogin(provider) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (server && !isSocialProviderConfigured(provider)) {
        const label = socialProviders.find(([id]) => id === provider)[1];
        throw new Error(
          `${label} 로그인 설정이 아직 준비되지 않았습니다. 관리자에게 문의해주세요.`,
        );
      }
      if (server && provider === "GOOGLE" && !googleReady) {
        await loadGoogleIdentity();
        setGoogleReady(true);
        setGoogleError("");
        setBusy(false);
        setError("Google 로그인 준비가 완료되었습니다. 버튼을 다시 눌러주세요.");
        return;
      }
      const account = await beginSocialLogin(provider, rememberMe);
      if (account) onLogin(account.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  async function handleLoginSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const account = await authApi.login(username, password, rememberMe);
      onLogin(account.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="reference-auth">
      <header className="login-brandbar">
        <button className="login-brand" onClick={onAbout}>
          <BrandLogo english />
        </button>
        <span>구독·고정비 관리 플랫폼</span>
      </header>
      <main className="login-shell">
        <section className="login-story">
          <span className="login-eyebrow">SMART FIXED COST MANAGEMENT</span>
          <h1>
            구독, 고정비를
            <br />
            한눈에 관리하세요.
          </h1>
          <p className="login-intro">
            흩어진 구독과 고정비를 한곳에서 관리하고,
            <br />
            나에게 맞는 절감 솔루션을 만나보세요.
          </p>
          <div className="login-benefits">
            {[
              ["▣", "구독 관리", "모든 구독 서비스를 한곳에서"],
              ["▥", "지출 분석", "월별 지출을 한눈에"],
              ["▦", "캘린더", "결제 일정을 미리 확인"],
              ["♧", "커뮤니티", "절약 노하우를 함께 공유"],
            ].map(([icon, title, copy]) => (
              <div key={title}>
                <i aria-hidden="true">{icon}</i>
                <span>
                  <strong>{title}</strong>
                  <small>{copy}</small>
                </span>
              </div>
            ))}
          </div>
          <div className="login-preview">
            <div className="login-preview-heading">
              <b>
                <BrandLogo english />
              </b>
              <small>대시보드 미리보기 · 예시</small>
            </div>
            <div className="login-preview-stats">
              <div>
                <small>이번 달 지출 금액</small>
                <strong>₩ 42,500</strong>
                <small>구독 현황을 한눈에</small>
              </div>
              <div>
                <small>구독 서비스</small>
                <strong>5개</strong>
                <small>월별 구독 개수</small>
              </div>
              <div>
                <small>절약 가능 금액</small>
                <strong>₩ 15,000</strong>
                <small>맞춤 절감 분석</small>
              </div>
            </div>
            <div className="login-preview-bars" aria-hidden="true">
              {[34, 58, 49, 77, 62, 91].map((height, i) => (
                <i key={i} style={{ height: height + "%" }} />
              ))}
            </div>
            <p>서비스 이해를 돕기 위한 화면 예시입니다.</p>
          </div>
        </section>
        <section className="login-form-panel">
          {showSignupForm ? (
            <SignupForm
              onCancel={() => setShowSignupForm(false)}
              onComplete={(memberName) => {
                setUsername(memberName);
                setPassword("");
                setError("");
                setNotice("회원가입이 완료되었습니다. 로그인해주세요.");
                setShowSignupForm(false);
              }}
            />
          ) : (
            <>
              <h2>로그인</h2>
              {notice && <p role="status">{notice}</p>}
              <p className="login-subtitle">RoutineSlim에 로그인하고 나만의 구독을 관리하세요.</p>
              <form onSubmit={handleLoginSubmit}>
                <label htmlFor="signin-id">
                  이메일 또는 아이디 <em>*</em>
                </label>
                <input
                  id="signin-id"
                  aria-label="아이디"
                  value={username}
                  required
                  maxLength={255}
                  autoComplete="username"
                  placeholder="이메일 또는 아이디를 입력하세요"
                  onChange={(e) => setUsername(e.target.value)}
                />
                <label htmlFor="signin-password">
                  비밀번호 <em>*</em>
                </label>
                <input
                  id="signin-password"
                  aria-label="비밀번호"
                  type="password"
                  value={password}
                  required
                  maxLength={128}
                  autoComplete="current-password"
                  placeholder="비밀번호를 입력하세요"
                  onChange={(e) => setPassword(e.target.value)}
                />
                <div className="login-options">
                  <label>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    로그인 상태 유지
                  </label>
                </div>
                <button className="login-submit" disabled={busy}>
                  {busy ? "로그인 중..." : "로그인"}
                </button>
              </form>
              <nav className="login-help">
                <button
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    setNotice("");
                    setShowSignupForm(true);
                  }}
                >
                  회원가입
                </button>
                <button type="button" disabled={busy} onClick={() => setRecovery("id")}>
                  아이디 찾기
                </button>
                <button type="button" disabled={busy} onClick={() => setRecovery("password")}>
                  비밀번호 찾기
                </button>
                <button onClick={onAbout}>서비스 소개</button>
                <button onClick={onSupport}>고객센터</button>
              </nav>
            </>
          )}
          <div className="social-login-actions" aria-label="소셜 로그인">
            <p>또는 간편 로그인</p>
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            {!error && googleError && <p role="alert">{googleError}</p>}
            {socialProviders.map(([provider, label]) => (
              <button
                key={provider}
                type="button"
                className={`social-login-button ${provider.toLowerCase()}`}
                disabled={busy}
                onClick={() => handleSocialLogin(provider)}
              >
                {label} 로그인
              </button>
            ))}
          </div>
        </section>
      </main>
      {recovery && (
        <Modal
          title={recovery === "id" ? "아이디 찾기" : "비밀번호 찾기"}
          onClose={() => setRecovery(null)}
        >
          <p>
            {recovery === "id"
              ? "현재 서버에서 이름과 전화번호로 아이디를 조회할 수 없습니다."
              : "현재 서버에서 이름·전화번호·이메일을 확인해 비밀번호를 재설정할 수 없습니다."}
          </p>
          <p>소셜 계정으로 가입했다면 가입할 때 사용한 로그인 버튼을 선택해 주세요.</p>
          {onSupport && (
            <div className="feature-form-actions">
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  setRecovery(null);
                  onSupport();
                }}
              >
                고객센터
              </button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

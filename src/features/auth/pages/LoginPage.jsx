import { getApiConfig } from "../../../shared/api/apiConfig";
import { isSocialProviderConfigured, loadGoogleIdentity } from "../social/oauthProviders";
import { beginSocialLogin, finishSocialLogin, isSocialCallback } from "../social/socialLogin";
import SignupForm from "../components/SignupForm";
import AccountRecoveryDialog from "../components/AccountRecoveryDialog";
import * as authApi from "../api/authApi";
import BrandLogo from "../../../shared/components/BrandLogo";
import "../styles/login.css";
import React, { useEffect, useRef, useState } from "react";

export default function LoginPage({ onLogin, onAbout, onSupport }) {
  const server = getApiConfig().mode === "server-dev";
  const googleConfigured = server && isSocialProviderConfigured("GOOGLE");
  const [googleReady, setGoogleReady] = useState(false);
  const [socialError, setSocialError] = useState("");
  useEffect(() => {
    if (!googleConfigured) return;
    let active = true;
    loadGoogleIdentity()
      .then(() => {
        if (active) setGoogleReady(true);
      })
      .catch(() => {});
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
  const [showPassword, setShowPassword] = useState(false);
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
        if (active) setSocialError(err.message);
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
    setSocialError("");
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
        setBusy(false);
        setSocialError("Google 로그인 준비가 완료되었습니다. 버튼을 다시 눌러주세요.");
        return;
      }
      const account = await beginSocialLogin(provider, rememberMe);
      if (account) onLogin(account.id);
    } catch (err) {
      setSocialError(err.message);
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
        <div className="login-brand">
          <BrandLogo english />
        </div>
        <nav className="login-site-links" aria-label="서비스 안내">
          {onAbout && (
            <button type="button" onClick={onAbout}>
              서비스 소개
            </button>
          )}
          {onSupport && (
            <button type="button" onClick={onSupport}>
              고객센터
            </button>
          )}
        </nav>
      </header>
      <main className="login-shell">
        <section className="login-form-panel" aria-label={showSignupForm ? "회원가입" : "로그인"}>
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
              <h1>로그인</h1>
              {notice && (
                <p className="login-notice" role="status">
                  {notice}
                </p>
              )}
              <form onSubmit={handleLoginSubmit}>
                <label htmlFor="signin-id">{server ? "아이디" : "이메일 또는 아이디"}</label>
                <input
                  id="signin-id"
                  aria-label="아이디"
                  value={username}
                  required
                  maxLength={255}
                  autoComplete="username"
                  placeholder={server ? "아이디를 입력하세요" : "이메일 또는 아이디를 입력하세요"}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <label htmlFor="signin-password">비밀번호</label>
                <div className="login-password-control">
                  <input
                    id="signin-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    required
                    maxLength={128}
                    autoComplete="current-password"
                    placeholder="비밀번호를 입력하세요"
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label="비밀번호 표시"
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? "숨기기" : "보기"}
                  </button>
                </div>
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
                {error && (
                  <p className="login-error" role="alert">
                    {error}
                  </p>
                )}
                <button className="login-submit" disabled={busy}>
                  {busy ? "로그인 중..." : "로그인"}
                </button>
              </form>
              <nav className="login-help" aria-label="계정 찾기">
                <button type="button" disabled={busy} onClick={() => setRecovery({ type: "id" })}>
                  아이디 찾기
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRecovery({ type: "password" })}
                >
                  비밀번호 찾기
                </button>
              </nav>
            </>
          )}
          {!showSignupForm && (
            <>
              <div className="social-login-actions" aria-label="소셜 로그인">
                <p>또는 간편 로그인</p>
                {socialError && (
                  <p className="login-error" role="alert">
                    {socialError}
                  </p>
                )}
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
              <div className="login-register">
                <span>처음이신가요?</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    setSocialError("");
                    setNotice("");
                    setShowPassword(false);
                    setShowSignupForm(true);
                  }}
                >
                  회원가입
                </button>
              </div>
            </>
          )}
        </section>
        <aside className="login-story" aria-labelledby="login-story-title">
          <div>
            <h2 id="login-story-title">
              흩어진 구독을
              <br />
              한곳에 모으세요.
            </h2>
            <p>다음 결제일부터 이번 달 고정비까지 확인하고, 줄일 수 있는 지출을 찾아보세요.</p>
          </div>
          <ul className="login-product-points">
            <li>
              <span aria-hidden="true">▦</span>결제 예정일
            </li>
            <li>
              <span aria-hidden="true">₩</span>월별 구독 지출
            </li>
            <li>
              <span aria-hidden="true">↘</span>맞춤 절약 분석
            </li>
          </ul>
        </aside>
      </main>
      {recovery && (
        <AccountRecoveryDialog
          type={recovery.type}
          email={recovery.email}
          onClose={() => setRecovery(null)}
          onResetPassword={(email) => setRecovery({ type: "password", email })}
          onComplete={(memberName) => {
            setUsername(memberName);
            setPassword("");
            setShowPassword(false);
            setError("");
            setSocialError("");
            setNotice("비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.");
            setRecovery(null);
          }}
        />
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { Field, FormFeedback, Modal } from "../../../shared/components/PagePrimitives";
import { findId, resetPassword, sendPasswordCode, verifyPasswordCode } from "../api/authApi";
import { isEmail, validatePassword } from "./accountFormValidation";

const FIVE_MINUTES = 5 * 60 * 1000;
const RESEND_COOLDOWN = 60 * 1000;
const MAX_RESENDS = 3;

function useRecoveryRequest() {
  const pending = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => pending.current?.abort(), []);

  async function run(action, onSuccess) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setError("");
    setBusy(true);
    try {
      const response = await action(controller.signal);
      if (!controller.signal.aborted) onSuccess(response);
    } catch (error) {
      if (!controller.signal.aborted) setError(error.message || "잠시 후 다시 시도해 주세요.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return { busy, error, setError, run };
}

function validateAccount(value, email, requiredMessage) {
  if (!value || !email) return requiredMessage;
  if (!isEmail(email)) return "이메일 형식을 확인해 주세요.";
  return "";
}

function FindIdForm({ onClose, onResetPassword }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [result, setResult] = useState("");
  const { busy, error, setError, run } = useRecoveryRequest();
  const resultHeading = useRef(null);
  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);

  function submit(event) {
    event.preventDefault();
    const account = { name: name.trim(), email: email.trim() };
    const invalid = validateAccount(account.name, account.email, "이름과 이메일을 입력해 주세요.");
    if (invalid) return setError(invalid);
    void run(
      (signal) => findId(account, signal),
      (memberName) => {
        if (typeof memberName !== "string" || !memberName.trim()) {
          setError(
            "입력한 이름과 이메일로 가입된 아이디가 없어요. 소셜 계정은 가입할 때 사용한 로그인 버튼을 이용해 주세요.",
          );
          return;
        }
        const id = memberName.trim();
        const visible = id.length <= 3 ? 0 : 3;
        setResult(id.includes("*") ? id : id.slice(0, visible) + "*".repeat(id.length - visible));
      },
    );
  }

  if (result)
    return (
      <div className="feature-form recovery-form">
        <div className="recovery-result">
          <h3 ref={resultHeading} tabIndex={-1}>
            찾은 아이디
          </h3>
          <strong>{result}</strong>
          <p>전체 아이디는 가입한 이메일에서 확인할 수 있어요.</p>
        </div>
        <div className="feature-form-actions recovery-actions">
          <button type="button" className="secondary" onClick={() => onResetPassword(email.trim())}>
            비밀번호 재설정
          </button>
          <button type="button" className="primary" onClick={onClose}>
            로그인으로 돌아가기
          </button>
        </div>
      </div>
    );

  return (
    <form className="feature-form recovery-form" onSubmit={submit} aria-busy={busy} noValidate>
      <p>가입할 때 등록한 이름과 이메일을 입력해 주세요.</p>
      <Field label="이름">
        <input
          autoComplete="name"
          value={name}
          maxLength={50}
          onChange={(event) => setName(event.target.value)}
          disabled={busy}
          required
        />
      </Field>
      <Field label="이메일">
        <input
          type="email"
          autoComplete="email"
          value={email}
          maxLength={255}
          onChange={(event) => setEmail(event.target.value)}
          disabled={busy}
          required
        />
      </Field>
      <FormFeedback error={error} />
      <div className="feature-form-actions recovery-actions">
        <button className="primary" disabled={busy}>
          {busy ? "찾는 중…" : "아이디 찾기"}
        </button>
      </div>
    </form>
  );
}

function PasswordResetForm({ initialEmail, initialMemberName, onComplete }) {
  const [step, setStep] = useState("request");
  const [memberName, setMemberName] = useState(initialMemberName || "");
  const [email, setEmail] = useState(initialEmail || "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [token, setToken] = useState(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [resends, setResends] = useState(0);
  const [now, setNow] = useState(0);
  const [notice, setNotice] = useState("");
  const { busy, error, setError, run } = useRecoveryRequest();
  const nextField = useRef(null);

  function restart(message = "") {
    setStep("request");
    setCode("");
    setToken(null);
    setPassword("");
    setConfirmation("");
    setExpiresAt(0);
    setResendAt(0);
    setResends(0);
    setNotice("");
    setError(message);
  }

  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  useEffect(() => {
    if (busy || step === "request") return;
    if (now >= expiresAt || /만료|시간\s*초과|다시 인증해 주세요|인증 횟수를 초과/.test(error)) {
      restart(error || "유효 시간이 지났어요. 인증번호를 다시 받아 주세요.");
    }
  }, [busy, error, expiresAt, now, step]);

  useEffect(() => {
    nextField.current?.focus();
  }, [step]);

  function requestCode(resending = false) {
    const account = { memberName: memberName.trim(), email: email.trim() };
    const invalid = validateAccount(
      account.memberName,
      account.email,
      "아이디와 이메일을 입력해 주세요.",
    );
    if (invalid) return setError(invalid);
    if (resending && (resends >= MAX_RESENDS || Date.now() < resendAt)) return;
    setNotice("");
    void run(
      (signal) => sendPasswordCode(account, signal),
      () => {
        const sentAt = Date.now();
        setNow(sentAt);
        setExpiresAt(sentAt + FIVE_MINUTES);
        setResendAt(sentAt + RESEND_COOLDOWN);
        setCode("");
        if (resending) setResends((count) => count + 1);
        setStep("verify");
        setNotice("이메일에서 가장 최근에 받은 인증번호를 확인해 주세요.");
      },
    );
  }

  function submit(event) {
    event.preventDefault();
    if (step === "request") return requestCode();
    if (Date.now() >= expiresAt)
      return restart("유효 시간이 지났어요. 인증번호를 다시 받아 주세요.");
    setNotice("");
    if (step === "verify") {
      if (!/^\d{6}$/.test(code)) return setError("인증번호 6자리를 입력해 주세요.");
      void run(
        (signal) =>
          verifyPasswordCode({ memberName: memberName.trim(), email: email.trim(), code }, signal),
        (value) => {
          if (typeof value !== "string" || !value.trim()) {
            setError("인증 응답을 확인할 수 없어요. 인증번호를 다시 받아 주세요.");
            return;
          }
          const verifiedAt = Date.now();
          setToken(value);
          setCode("");
          setNow(verifiedAt);
          setExpiresAt(verifiedAt + FIVE_MINUTES);
          setStep("reset");
        },
      );
      return;
    }
    const invalid = validatePassword(password, confirmation);
    if (invalid) return setError(invalid);
    void run(
      (signal) => resetPassword({ resetToken: token, newPassword: password }, signal),
      () => onComplete(memberName.trim()),
    );
  }

  const seconds = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const remaining = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const resendSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const steps = {
    request: ["1 / 3 · 이메일 인증", "인증번호 받기"],
    verify: ["2 / 3 · 인증번호 확인", "인증번호 확인"],
    reset: ["3 / 3 · 새 비밀번호", "비밀번호 변경"],
  };

  return (
    <form className="feature-form recovery-form" onSubmit={submit} aria-busy={busy} noValidate>
      <div className="recovery-step">
        <span>{steps[step][0]}</span>
        {step !== "request" && <span aria-label={`남은 시간 ${remaining}`}>{remaining}</span>}
      </div>
      {step === "request" && (
        <>
          <p>
            가입한 아이디와 이메일을 입력해 주세요. 소셜 계정은 가입할 때 사용한 로그인 버튼을
            이용해 주세요.
          </p>
          <Field label="아이디">
            <input
              ref={nextField}
              autoComplete="username"
              maxLength={50}
              value={memberName}
              onChange={(event) => setMemberName(event.target.value)}
              disabled={busy}
              required
            />
          </Field>
          <Field label="이메일">
            <input
              type="email"
              autoComplete="email"
              maxLength={255}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy}
              required
            />
          </Field>
        </>
      )}
      {step === "verify" && (
        <>
          <p>
            <strong>{email.trim()}</strong>에서 받은 6자리 인증번호를 입력해 주세요.
          </p>
          <Field label="인증번호">
            <input
              ref={nextField}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              disabled={busy}
              required
            />
          </Field>
          <div className="recovery-resend">
            <button
              type="button"
              className="secondary small"
              onClick={() => requestCode(true)}
              disabled={busy || resendSeconds > 0 || resends >= MAX_RESENDS}
            >
              인증번호 다시 보내기
              {resendSeconds > 0 && resends < MAX_RESENDS ? ` (${resendSeconds}초)` : ""}
            </button>
            <small>재발송 {MAX_RESENDS - resends}회 남음</small>
          </div>
        </>
      )}
      {step === "reset" && (
        <>
          <p>새 비밀번호를 8자 이상으로 입력해 주세요.</p>
          <Field label="새 비밀번호">
            <input
              ref={nextField}
              type="password"
              autoComplete="new-password"
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              required
            />
          </Field>
          <Field label="새 비밀번호 확인">
            <input
              type="password"
              autoComplete="new-password"
              maxLength={72}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              disabled={busy}
              required
            />
          </Field>
        </>
      )}
      <FormFeedback error={error} message={notice} />
      <div className="feature-form-actions recovery-actions">
        {step !== "request" && (
          <button type="button" className="secondary" onClick={() => restart()} disabled={busy}>
            처음으로
          </button>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "처리 중…" : steps[step][1]}
        </button>
      </div>
    </form>
  );
}

export default function AccountRecoveryDialog({
  type,
  email,
  memberName,
  onClose,
  onResetPassword,
  onComplete,
}) {
  return (
    <Modal title={type === "id" ? "아이디 찾기" : "비밀번호 재설정"} onClose={onClose}>
      {type === "id" ? (
        <FindIdForm onClose={onClose} onResetPassword={onResetPassword} />
      ) : (
        <PasswordResetForm
          initialEmail={email}
          initialMemberName={memberName}
          onComplete={onComplete}
        />
      )}
    </Modal>
  );
}

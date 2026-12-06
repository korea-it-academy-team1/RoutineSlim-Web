import React, { useState } from "react";
import { apiRequest } from "../../../shared/api/apiClient";
import {
  browserPushConfigured,
  enableBrowserPush,
  pushMember,
  revokeBrowserPush,
} from "../../../shared/notifications/browserPush";

const send = (body) => apiRequest("/device/token", { method: "POST", body });

export default function BrowserPushSettings({ user }) {
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(() => browserPushConfigured && pushMember() === user);
  const [error, setError] = useState("");

  async function toggle() {
    setError("");
    setBusy(true);
    try {
      if (enabled) await revokeBrowserPush(user, send);
      else await enableBrowserPush(user, send);
      setEnabled(!enabled);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (!browserPushConfigured) return null;
  return (
    <section className="panel">
      <h2>브라우저 푸시 알림</h2>
      <p role="status">{enabled ? "이 브라우저에서 수신 중" : "이 브라우저에서 수신 안 함"}</p>
      <button className="secondary" disabled={busy} onClick={toggle}>
        {enabled ? "푸시 알림 끄기" : "푸시 알림 켜기"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

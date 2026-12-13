import { isUuid } from "../../lib/identifiers";
import { isServerTokens } from "../serverClient";
const SESSION_KEY = "routineslim.server-dev.member.v1";
let memorySession = null;
export function getMemberSession() {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    if (!stored) return memorySession;
    if (isUuid(stored)) return { id: stored };
    const session = JSON.parse(stored);
    return isUuid(session?.id) && isServerTokens(session) ? session : null;
  } catch {
    return memorySession;
  }
}
export function clearMemberSession() {
  memorySession = null;
  for (const storage of [sessionStorage, localStorage]) {
    try {
      storage.removeItem(SESSION_KEY);
    } catch {
      /* Memory is still cleared. */
    }
  }
}
export function storeMemberSession(id, rememberMe, tokens, sessionId) {
  if (!isUuid(id)) {
    clearMemberSession();
    throw new Error("서버 로그인 응답이 회원 UUID 형식이 아닙니다.");
  }
  const session = tokens
    ? {
        id,
        sessionId: sessionId ?? crypto.getRandomValues(new Uint32Array(4)).join("-"),
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      }
    : { id };
  clearMemberSession();
  try {
    (rememberMe ? localStorage : sessionStorage).setItem(
      SESSION_KEY,
      tokens ? JSON.stringify(session) : id,
    );
  } catch {
    memorySession = session;
  }
  return { id };
}
export function requireMemberId() {
  const id = getMemberSession()?.id;
  if (!isUuid(id)) {
    clearMemberSession();
    window.dispatchEvent(new Event("routineslim:unauthorized"));
    throw new Error("로그인이 필요합니다.");
  }
  return id;
}

export function isMemberRemembered() {
  try {
    return !sessionStorage.getItem(SESSION_KEY) && Boolean(localStorage.getItem(SESSION_KEY));
  } catch {
    return false;
  }
}

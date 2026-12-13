import { ApiError, createServerClient, isServerTokens } from "../serverClient";
import {
  requireMemberId,
  clearMemberSession,
  getMemberSession,
  isMemberRemembered,
  storeMemberSession,
} from "./memberSession";

function handleUnauthorized(_status, accessToken) {
  if (accessToken && getMemberSession()?.accessToken !== accessToken) return;
  clearMemberSession();
  window.dispatchEvent(new Event("routineslim:unauthorized"));
}

let refreshing;
function refreshMemberAuth(previous) {
  if (refreshing?.token === previous.refreshToken) return refreshing.promise;

  async function refresh() {
    const session = getMemberSession();
    if (session?.id !== previous.id || session.sessionId !== previous.sessionId) return null;
    if (session.refreshToken !== previous.refreshToken) return session.accessToken;
    try {
      const tokens = await request("/auth/refresh", {
        method: "POST",
        member: false,
        body: { refreshToken: session.refreshToken },
      });
      if (!isServerTokens(tokens))
        throw new ApiError("서버의 로그인 갱신 응답이 올바르지 않습니다.");
      if (getMemberSession()?.refreshToken !== session.refreshToken) return null;
      storeMemberSession(session.id, isMemberRemembered(), tokens, session.sessionId);
      return tokens.accessToken;
    } catch (error) {
      if ([400, 401, 403].includes(error.status))
        handleUnauthorized(error.status, session.accessToken);
      throw error;
    }
  }

  const locks = globalThis.navigator?.locks;
  const rotation = locks ? locks.request("routineslim-auth-refresh", refresh) : refresh();
  const promise = rotation.finally(() => {
    if (refreshing?.promise === promise) refreshing = null;
  });
  refreshing = { token: previous.refreshToken, promise };
  return promise;
}

export const client = createServerClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL || "",
  getMemberId: requireMemberId,
  getMemberAuth: getMemberSession,
  refreshMemberAuth,
  onUnauthorized: handleUnauthorized,
});
export const request = (path, options) => client.request(path, options);

export async function openMemberSession(result, rememberMe) {
  if (!isServerTokens(result)) return storeMemberSession(result, rememberMe);
  const profile = await request("/users/me", {
    member: false,
    headers: { Authorization: `Bearer ${result.accessToken}` },
  });
  return storeMemberSession(profile?.memberId, rememberMe, result);
}

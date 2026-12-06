import { getApiConfig } from "../../../shared/api/apiConfig";
import {
  authorizationRequest,
  requestGoogleToken,
  validateAuthorizationUrl,
} from "./oauthProviders";
import * as authApi from "../api/authApi";
const KEY = "routineslim.social.pending.v1";
let completion;
export function isSocialCallback() {
  const query = new URLSearchParams(window.location.search);
  return query.has("state") && (query.has("code") || query.has("error"));
}
export async function beginSocialLogin(provider, rememberMe) {
  const server = getApiConfig().mode === "server-dev";
  if (server && provider === "GOOGLE") {
    const token = await requestGoogleToken();
    return authApi.completeSocialLogin({ provider, token, rememberMe });
  }
  const result = server ? authorizationRequest(provider) : await authApi.startSocialLogin(provider);
  const url = validateAuthorizationUrl(provider, result.authorizationUrl);
  if (!result.state) throw new Error("소셜 로그인 상태를 확인할 수 없습니다.");
  sessionStorage.setItem(
    KEY,
    JSON.stringify({
      state: result.state,
      rememberMe,
      provider,
      redirectUri: result.redirectUri,
      returnPath: server ? window.location.pathname : undefined,
      expiresAt: Date.now() + 600000,
    }),
  );
  window.location.assign(url);
}
export async function finishSocialLogin() {
  // StrictMode replays effects; exchange each one-use authorization code once.
  if (completion) return completion;
  const query = new URLSearchParams(window.location.search);
  let stored;
  try {
    stored = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    throw new Error("소셜 로그인에 필요한 브라우저 저장소를 사용할 수 없습니다.");
  }
  let pending;
  try {
    pending = JSON.parse(stored);
  } catch {
    // A malformed saved request is rejected by the state check.
  }
  const code = query.get("code"),
    state = query.get("state"),
    error = query.get("error");
  const url = new URL(window.location.href);
  for (const key of ["code", "state", "error", "error_description", "scope", "authuser", "prompt"])
    url.searchParams.delete(key);
  const server = getApiConfig().mode === "server-dev";
  const matches = Boolean(state && pending?.state === state && pending.expiresAt >= Date.now());
  const returnPath =
    server && matches && /^\/(?![\\/])/.test(pending.returnPath || "")
      ? pending.returnPath
      : url.pathname;
  const callbackAddress = url.origin + url.pathname;
  window.history.replaceState(window.history.state, "", returnPath + url.search + url.hash);
  if (!matches)
    throw new Error("소셜 로그인 요청이 만료되었거나 일치하지 않습니다. 다시 시작해주세요.");
  if (server && callbackAddress !== pending.redirectUri)
    throw new Error("등록된 소셜 로그인 콜백 주소와 일치하지 않습니다.");
  if (server && (error || !code))
    throw new Error("소셜 로그인이 취소되었거나 완료되지 않았습니다.");
  completion = authApi.completeSocialLogin({
    code,
    state,
    error,
    rememberMe: pending.rememberMe,
    ...(server && {
      provider: pending.provider,
      redirectUri: pending.redirectUri,
    }),
  });
  completion
    .finally(() => {
      completion = undefined;
    })
    .catch(() => {});
  return completion;
}

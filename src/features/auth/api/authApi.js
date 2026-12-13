import { apiRequest } from "../../../shared/api/apiClient";
import { getApiConfig } from "../../../shared/api/apiConfig";

export function getSession() {
  return apiRequest("/api/me");
}

export function logout() {
  return apiRequest("/api/logout", { method: "POST" });
}

export function login(id, password, rememberMe) {
  return apiRequest("/api/login", {
    method: "POST",
    body: { id, password, rememberMe },
  });
}

export function signup(body) {
  return apiRequest("/api/signup", { method: "POST", body });
}

export function startSocialLogin(provider) {
  return apiRequest("/api/social/start", { method: "POST", body: { provider } });
}
export function completeSocialLogin(body) {
  return apiRequest("/api/social/code", { method: "POST", body });
}

function recover(action, body, signal) {
  if (getApiConfig().mode !== "server-dev")
    throw new Error("앱과 연결된 서버에서 계정 찾기를 사용할 수 있습니다.");
  return apiRequest(`/api/auth/recovery/${action}`, { method: "POST", body, signal });
}

export const findId = (body, signal) => recover("find-id", body, signal);
export const sendPasswordCode = (body, signal) => recover("send-code", body, signal);
export const verifyPasswordCode = (body, signal) => recover("verify-code", body, signal);
export const resetPassword = (body, signal) => recover("reset", body, signal);

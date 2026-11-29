import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
});

it.each(["KAKAO", "NAVER"])(
  "uses a fixed callback and exchanges the %s code once",
  async (provider) => {
    vi.resetModules();
    vi.stubEnv("VITE_SOCIAL_CALLBACK_PATH", "/login");
    vi.stubEnv("VITE_KAKAO_CLIENT_ID", "kakao-public-id");
    vi.stubEnv("VITE_NAVER_CLIENT_ID", "naver-public-id");
    vi.stubEnv("VITE_API_MODE", "server-dev");
    window.history.replaceState({}, "", "/#login");
    const { authorizationRequest } = await import("../../features/auth/social/oauthProviders");
    const { finishSocialLogin } = await import("../../features/auth/social/socialLogin");
    const { redirectUri, state, authorizationUrl } = authorizationRequest(provider);
    expect(new URL(authorizationUrl).searchParams.get("redirect_uri")).toBe(
      window.location.origin + "/login",
    );
    expect(redirectUri).toBe(window.location.origin + "/login");
    sessionStorage.setItem(
      "routineslim.social.pending.v1",
      JSON.stringify({
        provider,
        state,
        redirectUri,
        returnPath: "/",
        expiresAt: Date.now() + 60000,
      }),
    );
    window.history.replaceState({}, "", `/login?state=${state}&code=provider-code`);
    const memberId = "01900000-0000-7000-8000-000000000001";
    const fetch = vi.fn(async () => ({ ok: true, text: async () => JSON.stringify(memberId) }));
    vi.stubGlobal("fetch", fetch);
    await Promise.all([finishSocialLogin(), finishSocialLogin()]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("/auth/social/login");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      provider,
      code: "provider-code",
      redirectUri,
      state,
    });
    expect(window.location.pathname + window.location.search).toBe("/");
  },
);

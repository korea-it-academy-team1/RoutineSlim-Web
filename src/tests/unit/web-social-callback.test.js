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

it("rejects a code on a different callback path without exchanging it", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_API_MODE", "server-dev");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  sessionStorage.setItem(
    "routineslim.social.pending.v1",
    JSON.stringify({
      state: "valid-state",
      provider: "NAVER",
      redirectUri: window.location.origin + "/login",
      expiresAt: Date.now() + 60000,
    }),
  );
  window.history.replaceState({}, "", "/different?code=provider-code&state=valid-state");
  const { finishSocialLogin } = await import("../../features/auth/social/socialLogin");
  await expect(finishSocialLogin()).rejects.toThrow("콜백 주소");
  expect(fetch).not.toHaveBeenCalled();
  expect(window.location.search).toBe("");
});

it("reports a blocked Google popup", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "google-web-client-id");
  vi.stubGlobal("google", {
    accounts: {
      oauth2: {
        initTokenClient: ({ error_callback }) => ({
          requestAccessToken: () => error_callback({ type: "popup_failed_to_open" }),
        }),
      },
    },
  });
  const { requestGoogleToken } = await import("../../features/auth/social/oauthProviders");
  await expect(requestGoogleToken()).rejects.toThrow("팝업을 허용");
});

it("reports unavailable callback storage without contacting the server", async () => {
  vi.resetModules();
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const storage = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  try {
    window.history.replaceState({}, "", "/login?code=provider-code&state=check");
    const { finishSocialLogin } = await import("../../features/auth/social/socialLogin");
    await expect(finishSocialLogin()).rejects.toThrow("브라우저 저장소");
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    storage.mockRestore();
  }
});

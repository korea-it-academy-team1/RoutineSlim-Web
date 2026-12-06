const providers = {
  GOOGLE: { clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID, host: "accounts.google.com" },
  KAKAO: {
    clientId: import.meta.env.VITE_KAKAO_CLIENT_ID,
    host: "kauth.kakao.com",
    path: "/oauth/authorize",
  },
  NAVER: {
    clientId: import.meta.env.VITE_NAVER_CLIENT_ID,
    host: "nid.naver.com",
    path: "/oauth2.0/authorize",
  },
};

let googleSdk;
export function isSocialProviderConfigured(provider) {
  return Boolean(providers[provider]?.clientId?.trim());
}

export function validateAuthorizationUrl(provider, authorizationUrl) {
  const url = new URL(authorizationUrl);
  if (
    url.protocol !== "https:" ||
    url.hostname !== providers[provider]?.host ||
    url.port ||
    url.username ||
    url.password
  )
    throw new Error("소셜 로그인 주소를 확인할 수 없습니다.");
  return url.href;
}

export function authorizationRequest(provider) {
  const state = Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  if (!isSocialProviderConfigured(provider)) throw new Error("소셜 로그인 설정을 확인해주세요.");
  const callback = new URL(
    import.meta.env.VITE_SOCIAL_CALLBACK_PATH || "/login",
    window.location.origin,
  );
  if (callback.origin !== window.location.origin || callback.search || callback.hash)
    throw new Error("소셜 로그인 콜백 경로를 확인해주세요.");
  const redirectUri = callback.href;
  const { host, path } = providers[provider];
  const url = new URL(path, `https://${host}`);
  url.search = new URLSearchParams({
    client_id: providers[provider].clientId.trim(),
    redirect_uri: redirectUri,
    response_type: "code",
    state,
  });
  return { authorizationUrl: url.href, state, redirectUri };
}

export function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2?.initTokenClient) return Promise.resolve();
  googleSdk ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    const timeout = window.setTimeout(() => finish(false), 10000);
    function finish(loaded) {
      window.clearTimeout(timeout);
      script.onload = script.onerror = null;
      if (loaded) resolve();
      else {
        script.remove();
        reject(new Error("Google 로그인 모듈을 불러오지 못했습니다. 다시 시도해주세요."));
      }
    }
    script.onload = () => finish(Boolean(window.google?.accounts?.oauth2?.initTokenClient));
    script.onerror = () => finish(false);
    document.head.append(script);
  }).catch((error) => {
    googleSdk = undefined;
    throw error;
  });
  return googleSdk;
}

export function requestGoogleToken() {
  return new Promise((resolve, reject) => {
    const fail = (code) =>
      reject(
        new Error(
          code === "popup_failed_to_open"
            ? "Google 로그인 팝업을 열 수 없습니다. 브라우저에서 팝업을 허용해주세요."
            : ["popup_closed", "access_denied"].includes(code)
              ? "Google 로그인이 취소되었습니다. 다시 시도해주세요."
              : "Google 로그인을 완료하지 못했습니다. 등록된 웹 주소와 Client ID를 확인해주세요.",
        ),
      );
    const client = window.google?.accounts?.oauth2?.initTokenClient({
      client_id: providers.GOOGLE.clientId.trim(),
      scope: "openid email profile",
      callback: ({ access_token, error }) => (access_token ? resolve(access_token) : fail(error)),
      error_callback: ({ type }) => fail(type),
    });
    if (!client) return fail();
    client.requestAccessToken();
  });
}

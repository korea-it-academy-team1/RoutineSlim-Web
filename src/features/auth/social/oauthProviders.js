const providers = {
  GOOGLE: { clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID },
  KAKAO: {
    clientId: import.meta.env.VITE_KAKAO_CLIENT_ID,
    url: "https://kauth.kakao.com/oauth/authorize",
  },
  NAVER: {
    clientId: import.meta.env.VITE_NAVER_CLIENT_ID,
    url: "https://nid.naver.com/oauth2.0/authorize",
  },
};

let googleSdk;
export function isSocialProviderConfigured(provider) {
  return Boolean(providers[provider]?.clientId?.trim());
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
  const url = new URL(providers[provider].url);
  url.search = new URLSearchParams({
    client_id: providers[provider].clientId.trim(),
    redirect_uri: redirectUri,
    response_type: "code",
    state,
  });
  return { authorizationUrl: url.href, state, redirectUri };
}

export function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  googleSdk ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2?.initTokenClient) resolve();
      else {
        script.remove();
        reject(new Error("Google 로그인 모듈을 불러오지 못했습니다."));
      }
    };
    script.onerror = () => {
      script.remove();
      reject(new Error("Google 로그인 모듈을 불러오지 못했습니다."));
    };
    document.head.append(script);
  }).catch((error) => {
    googleSdk = undefined;
    throw error;
  });
  return googleSdk;
}

export function requestGoogleToken() {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error("Google 로그인을 완료하지 못했습니다."));
    const client = window.google?.accounts?.oauth2?.initTokenClient({
      client_id: providers.GOOGLE.clientId.trim(),
      scope: "openid email profile",
      callback: ({ access_token }) => (access_token ? resolve(access_token) : fail()),
      error_callback: fail,
    });
    if (!client) return fail();
    client.requestAccessToken();
  });
}

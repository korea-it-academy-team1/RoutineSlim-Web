export function resolveBackendUrl(env, key = "API_PROXY_TARGET") {
  const source =
    key === "API_PROXY_TARGET" && !env[key]?.trim() && env.EXPO_PUBLIC_API_URL?.trim()
      ? "EXPO_PUBLIC_API_URL"
      : key;
  const value = env[source]?.trim() || "http://localhost:8080";
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error(`${source}에는 HTTP 또는 HTTPS 서버 주소를 입력해주세요.`);
  return url;
}

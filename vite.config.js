import { defineConfig, loadEnv } from "vite";
import { resolveBackendUrl } from "./config/backend.js";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const frontendPort = Number(env.ROUTINESLIM_WEB_PORT?.trim() || 5173);
  if (!Number.isInteger(frontendPort) || frontendPort < 1 || frontendPort > 65535)
    throw new Error("ROUTINESLIM_WEB_PORT에는 1~65535 사이의 포트를 입력해주세요.");
  const backendUrl = resolveBackendUrl(env);
  const loopbackBackendPort = ["localhost", "127.0.0.1", "[::1]"].includes(backendUrl.hostname)
    ? Number(backendUrl.port || (backendUrl.protocol === "https:" ? 443 : 80))
    : null;
  if ([frontendPort, 4173].includes(loopbackBackendPort)) {
    throw new Error(
      "개발 서버와 백엔드 프록시 주소가 같습니다. API_PROXY_TARGET에는 별도로 실행 중인 Spring 서버 주소를 지정해주세요.",
    );
  }
  const proxy = Object.fromEntries(
    ["/api", "/auth", "/users", "/payment", "/usage", "/cleanup", "/device", "/inquiry"].map(
      (path) => [
        path,
        {
          target: backendUrl.href.replace(/\/+$/, ""),
          changeOrigin: true,
          configure(proxy) {
            proxy.on("proxyReq", (upstream, request) => {
              const scheme = request.socket.encrypted ? "https" : "http";
              if (request.headers.origin === `${scheme}://${request.headers.host}`)
                upstream.removeHeader("origin");
            });
          },
        },
      ],
    ),
  );
  return {
    test: {
      environment: "jsdom",
      globals: true,
      pool: "threads",
      poolOptions: { threads: { singleThread: true } },
    },
    server: { port: frontendPort, strictPort: true, proxy },
    preview: { port: 4173, strictPort: true, proxy },
  };
});

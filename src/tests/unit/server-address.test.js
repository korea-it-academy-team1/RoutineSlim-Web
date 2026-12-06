// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import configureVite from "../../../vite.config.js";
afterEach(() => vi.unstubAllEnvs());
it("keeps the fixed backend on localhost:8080 and uses a separate development port", () => {
  vi.stubEnv("API_PROXY_TARGET", "http://localhost:8080");
  const config = configureVite({ mode: "test" });
  expect(config.server.port).toBe(5173);
  expect(config.server.strictPort).toBe(true);
  expect(config.preview.port).toBe(4173);
  expect(config.server.proxy["/api"].target).toBe("http://localhost:8080");
  expect(config.server.proxy["/auth"].target).toBe("http://localhost:8080");
  expect(config.server.proxy["/inquiry"].target).toBe("http://localhost:8080");
});
it("rejects a proxy target that points back at the development server", () => {
  vi.stubEnv("API_PROXY_TARGET", "http://localhost:5173");
  expect(() => configureVite({ mode: "test" })).toThrow("프록시 주소가 같습니다");
});
it("supports 8081 through an override when Expo is stopped", () => {
  vi.stubEnv("ROUTINESLIM_WEB_PORT", "8081");
  expect(configureVite({ mode: "test" }).server.port).toBe(8081);
});

it("uses the app's Spring address when the web proxy has no override", () => {
  vi.stubEnv("API_PROXY_TARGET", "");
  vi.stubEnv("EXPO_PUBLIC_API_URL", "http://192.168.0.20:8080");
  const config = configureVite({ mode: "test" });
  expect(config.server.proxy["/auth"].target).toBe("http://192.168.0.20:8080");
  expect(config.server.proxy["/api"].target).toBe("http://192.168.0.20:8080");
});

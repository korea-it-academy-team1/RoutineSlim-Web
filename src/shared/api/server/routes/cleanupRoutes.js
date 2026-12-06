import { request } from "../serverConnection";

export function cleanupRoutes({ route, method, body }) {
  if (
    (route === "/cleanup" && ["GET", "POST"].includes(method)) ||
    (/^\/cleanup\/[\w-]+$/.test(route) && method === "DELETE")
  )
    return request(route, { method, body });
}

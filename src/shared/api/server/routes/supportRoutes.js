import { request } from "../serverConnection";
import { getMemberSession } from "../memberSession";

export function supportRoutes({ route, url, method, body }) {
  if (method === "GET" && /^\/api\/v1\/support\/(?:notices(?:\/\d+)?|faqs)$/.test(route))
    return request(route, { member: Boolean(getMemberSession()) });
  if (method === "GET" && route === "/api/v1/community/moderation") return request(route);
  if (/^\/api\/v1\/admin\/content\/(?:notice|faq)(?:\/\d+)?$/.test(route))
    return request(route, { method, body });
  if (method === "GET" && route === "/inquiry/history") return request(route + url.search);
  if (method === "POST" && route === "/inquiry/chat") return request(route, { method, body });
}

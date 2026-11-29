import { request } from "../serverConnection";

const postsPath = "/api/v1/community/posts";
const categories = { FREE: "자유", REVIEW: "후기", PARTY: "파티 모집" };
const mapPost = (post) => ({
  ...post,
  id: post.postId,
  authorId: post.authorName,
  category: categories[post.board],
});

async function listPosts(scope) {
  const posts = new Map();
  const size = 20;
  for (let page = 0; ; page++) {
    const query = new URLSearchParams({ page, size });
    if (scope) query.set("scope", scope);
    const batch = await request(`${postsPath}?${query}`);
    const previousSize = posts.size;
    for (const post of batch) posts.set(post.postId, mapPost(post));
    if (batch.length < size || posts.size === previousSize) return [...posts.values()];
  }
}

export async function communityRoutes({ route, method, body }) {
  if (route === "/api/v1/activity/me" && method === "GET") {
    const [posts, comments, joined] = await Promise.all([
      listPosts("MINE"),
      listPosts("COMMENTED"),
      listPosts("JOINED"),
    ]);
    return { posts, comments, joined };
  }
  if (route === postsPath) {
    if (method === "GET") return listPosts();
    if (method === "POST") return mapPost(await request(route, { method, body }));
  }
  if (new RegExp(`^${postsPath}/\\d+$`).test(route)) {
    if (["GET", "PUT"].includes(method)) return mapPost(await request(route, { method, body }));
    if (method === "DELETE") return request(route, { method });
  }
  if (new RegExp(`^${postsPath}/\\d+/comments$`).test(route)) {
    if (method === "GET")
      return (await request(route)).map((comment) => ({
        ...comment,
        id: comment.commentId,
        authorId: comment.authorName,
      }));
    if (method === "POST") return request(route, { method, body });
  }
  if (
    (method === "DELETE" && new RegExp(`^${postsPath}/\\d+/comments/\\d+$`).test(route)) ||
    (method === "POST" && new RegExp(`^${postsPath}/\\d+/views$`).test(route)) ||
    (method === "GET" && new RegExp(`^${postsPath}/\\d+/party/requests$`).test(route)) ||
    (method === "PATCH" && new RegExp(`^${postsPath}/\\d+/party/requests/\\d+$`).test(route))
  )
    return request(route, { method, body });
  if (["POST", "DELETE"].includes(method) && new RegExp(`^${postsPath}/\\d+/party$`).test(route))
    return mapPost(await request(route, { method }));
}

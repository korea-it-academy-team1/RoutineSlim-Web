import { getApiConfig } from "../../../shared/api/apiConfig";
import { parsePostTags } from "../utils/parseTags";
import { apiRequest } from "../../../shared/api/apiClient";

export function deleteActivity(tab, x) {
  return apiRequest(
    "/api/v1/community/posts/" + (tab === "comments" ? x.postId + "/comments/" + x.id : x.id),
    { method: "DELETE" },
  );
}

export function getActivityPath() {
  return "/api/v1/activity/me";
}

export function getPosts() {
  return apiRequest("/api/v1/community/posts");
}

export function getPost(id) {
  return apiRequest(`/api/v1/community/posts/${encodeURIComponent(id)}`);
}

export function getPostComments(post) {
  return apiRequest(`/api/v1/community/posts/${post.id}/comments`);
}

export function getPostLikeCount(post) {
  return apiRequest(`/api/v1/community/posts/${post.id}/likes/count`);
}

export function recordPostView(post) {
  return apiRequest(`/api/v1/community/posts/${post.id}/views`, {
    method: "POST",
  });
}

export function createPost(draft) {
  return apiRequest("/api/v1/community/posts", {
    method: "POST",
    body: postBody(draft),
  });
}

export function updatePost(selected, edit) {
  return apiRequest(`/api/v1/community/posts/${selected.id}`, {
    method: "PUT",
    body: postBody(edit),
  });
}

export function createComment(selected, value) {
  return apiRequest(`/api/v1/community/posts/${selected.id}/comments`, {
    method: "POST",
    body: { content: value },
  });
}

export function updateComment(selected, c, value) {
  return apiRequest(`/api/v1/community/posts/${selected.id}/comments/${c.id}`, {
    method: "PUT",
    body: { content: value.trim() },
  });
}

export function deleteComment(selected, c) {
  return apiRequest(`/api/v1/community/posts/${selected.id}/comments/${c.id}`, {
    method: "DELETE",
  });
}

export function togglePostLike(selected) {
  return apiRequest(`/api/v1/community/posts/${selected.id}/likes/toggle`, {
    method: "POST",
  });
}

export function reportPost(selected, reason) {
  return apiRequest(`/api/v1/community/posts/${selected.id}/reports`, {
    method: "POST",
    body: { reason: reason.trim() },
  });
}

export function deletePost(selected) {
  return apiRequest(`/api/v1/community/posts/${selected.id}`, {
    method: "DELETE",
  });
}

export function saveDraft(draft) {
  return apiRequest("/api/v1/community/draft", {
    method: "PUT",
    body: draft,
  });
}

export function getDraft() {
  return apiRequest("/api/v1/community/draft");
}

export function deleteDraft() {
  return apiRequest("/api/v1/community/draft", {
    method: "DELETE",
  });
}

export function changeParty(post, method) {
  return apiRequest(`/api/v1/community/posts/${post.id}/party`, { method });
}

export function getPartyRequests(post) {
  return apiRequest(`/api/v1/community/posts/${post.id}/party/requests`);
}

export function decidePartyRequest(post, requestId, status) {
  return apiRequest(`/api/v1/community/posts/${post.id}/party/requests/${requestId}`, {
    method: "PATCH",
    body: { status },
  });
}

function postBody(model) {
  if (getApiConfig().mode !== "server-dev") return { ...model, tags: parsePostTags(model.tags) };
  const { board = "FREE", title, content } = model;
  if (board !== "PARTY") return { board, title, content };
  return {
    board,
    title,
    content,
    serviceName: model.serviceName,
    recruitStatus: model.recruitStatus,
    currentMembers: Number(model.currentMembers),
    maxMembers: Number(model.maxMembers),
    pricePerMember: Number(model.pricePerMember),
    totalPrice:
      model.totalPrice == null || model.totalPrice === "" ? null : Number(model.totalPrice),
    settlementDay:
      model.settlementDay == null || model.settlementDay === ""
        ? null
        : Number(model.settlementDay),
  };
}

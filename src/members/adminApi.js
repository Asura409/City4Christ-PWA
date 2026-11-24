import { api } from "@/auth/session";

export async function searchAdminMembers(query, { cursor = "", limit = 50, signal } = {}) {
  const params = new URLSearchParams({ query: query.trim(), limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  const { data, meta } = await api.request(`/api/v1/admin/members?${params}`, { signal });
  return { members: Array.isArray(data) ? data : [], nextCursor: meta?.nextCursor || "" };
}

export async function getAdminMember(id, { signal } = {}) {
  return (await api.request(`/api/v1/admin/members/${encodeURIComponent(id)}`, { signal })).data;
}

export async function getAdminMemberAccessAudit(id, { cursor = "", limit = 20, signal } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  const { data, meta } = await api.request(
    `/api/v1/admin/members/${encodeURIComponent(id)}/access-audit?${params}`,
    { signal },
  );
  return { events: Array.isArray(data) ? data : [], nextCursor: meta?.nextCursor || "" };
}

export async function getChurchRoles(id, { signal } = {}) {
  return (await api.request(`/api/v1/admin/accounts/${encodeURIComponent(id)}/church-roles`, { signal })).data || [];
}

export async function changeChurchRole(id, { role, scope = "", reason, revoke = false }, { signal } = {}) {
  const suffix = revoke ? "/revoke" : "";
  return (await api.request(`/api/v1/admin/accounts/${encodeURIComponent(id)}/church-roles${suffix}`, {
    method: "POST",
    body: { role, scope, reason },
    signal,
  })).data;
}

export async function getAccountModeration(id, { signal } = {}) {
  return (await api.request(`/api/v1/admin/accounts/${encodeURIComponent(id)}/moderation`, { signal })).data;
}

export async function moderateAccount(id, body, { signal } = {}) {
  return (await api.request(`/api/v1/admin/accounts/${encodeURIComponent(id)}/moderation`, {
    method: "POST", body, signal,
  })).data;
}

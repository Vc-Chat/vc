/**
 * vc-api's communities (community package, README there): private groups
 * joined only by invite, with roles, permissions, categories, channels,
 * bans and invites. Outsiders get 404 for any of a community's routes.
 */
import { request } from "../http.ts";

/** What a member may do (vc-api's Permission). ADMINISTRATOR counts as all of them. */
export const PERMISSIONS = [
  "ADMINISTRATOR",
  "MANAGE_COMMUNITY",
  "MANAGE_ROLES",
  "MANAGE_CHANNELS",
  "KICK_MEMBERS",
  "BAN_MEMBERS",
  "MANAGE_INVITES",
  "CREATE_INVITE",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export type CommunitySummary = { id: string; name: string; ownerId: string };
export type Role = { id: string; name: string; position: number; permissions: Permission[] };
export type Category = { id: string; name: string; position: number };
export type Channel = { id: string; name: string; type: "TEXT" | "VOICE"; categoryId: string | null; position: number };
/** A community as one of its members sees it, with what the caller may do. */
export type Community = CommunitySummary & {
  memberPermissions: Permission[];
  myPermissions: Permission[];
  roles: Role[];
  categories: Category[];
  channels: Channel[];
};
/** Ids only: names come from GET /users/{id}. */
export type Member = { accountId: string; joinedAt: string; roleIds: string[] };
export type Ban = { accountId: string; reason: string | null; createdAt: string };
export type Invite = { code: string; createdBy: string; maxUses: number | null; uses: number; expiresAt: string };

const base = (id: string) => `/communities/${id}`;

export const communitiesApi = {
  // the community
  mine: () => request<CommunitySummary[]>("GET", "/communities"),
  create: (name: string) => request<Community>("POST", "/communities", { name }),
  get: (id: string) => request<Community>("GET", base(id)),
  /** null fields stay as they are. */
  update: (id: string, body: { name?: string; memberPermissions?: Permission[] }) => request<Community>("PATCH", base(id), body),
  /** The owner's alone. */
  remove: (id: string) => request<void>("DELETE", base(id)),

  // structure
  createCategory: (id: string, name: string) => request<Category>("POST", `${base(id)}/categories`, { name }),
  deleteCategory: (id: string, categoryId: string) => request<void>("DELETE", `${base(id)}/categories/${categoryId}`),
  createChannel: (id: string, body: { name: string; type: Channel["type"]; categoryId: string | null }) =>
    request<Channel>("POST", `${base(id)}/channels`, body),
  deleteChannel: (id: string, channelId: string) => request<void>("DELETE", `${base(id)}/channels/${channelId}`),

  // roles
  createRole: (id: string, body: { name: string; position?: number; permissions: Permission[] }) =>
    request<Role>("POST", `${base(id)}/roles`, body),
  updateRole: (id: string, roleId: string, body: { name?: string; position?: number; permissions?: Permission[] }) =>
    request<Role>("PATCH", `${base(id)}/roles/${roleId}`, body),
  deleteRole: (id: string, roleId: string) => request<void>("DELETE", `${base(id)}/roles/${roleId}`),

  // members
  members: (id: string) => request<Member[]>("GET", `${base(id)}/members`),
  /** The owner can't leave: they delete the community instead. */
  leave: (id: string) => request<void>("DELETE", `${base(id)}/members/me`),
  kick: (id: string, accountId: string) => request<void>("DELETE", `${base(id)}/members/${accountId}`),
  giveRole: (id: string, accountId: string, roleId: string) => request<void>("PUT", `${base(id)}/members/${accountId}/roles/${roleId}`),
  takeRole: (id: string, accountId: string, roleId: string) => request<void>("DELETE", `${base(id)}/members/${accountId}/roles/${roleId}`),

  // bans
  bans: (id: string) => request<Ban[]>("GET", `${base(id)}/bans`),
  ban: (id: string, accountId: string, reason?: string) =>
    request<void>("PUT", `${base(id)}/bans/${accountId}`, reason ? { reason } : undefined),
  unban: (id: string, accountId: string) => request<void>("DELETE", `${base(id)}/bans/${accountId}`),

  // invites
  /** maxUses null: unlimited; expiresInHours null: 7 days. */
  createInvite: (id: string, body: { maxUses?: number; expiresInHours?: number } = {}) =>
    request<Invite>("POST", `${base(id)}/invites`, body),
  invites: (id: string) => request<Invite[]>("GET", `${base(id)}/invites`),
  revokeInvite: (id: string, code: string) => request<void>("DELETE", `${base(id)}/invites/${encodeURIComponent(code)}`),
  /** Joins the community an invite code belongs to. */
  join: (code: string) => request<CommunitySummary>("POST", `/invites/${encodeURIComponent(code)}`),
};

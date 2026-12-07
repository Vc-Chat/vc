/**
 * vc-api endpoints, typed after its DTOs (~/vc-api, README there).
 * ponytail: communities, invites and /userinfo are not here yet: no screen uses them.
 */
import { auth, refresh, request, setTokens, type Tokens } from "../http.ts";

export type PublicUser = { id: string; name: string; username: string };

/** GET /userinfo (OIDC Core §5.3): the signed-in user's identity claims. */
export type UserInfo = { sub: string; preferred_username: string; email: string; email_verified: boolean };

export type Role = "OWNER" | "MEMBER";
export type ConversationSettings = { historyEnabled: boolean; membersCanEditInfo: boolean };
/** A conversation is an XMPP room (`jid`) only its participants can enter. */
export type Conversation = {
  id: string;
  jid: string;
  title: string | null;
  description: string | null;
  settings: ConversationSettings;
  createdAt: string;
  participants: { userId: string; role: Role; joinedAt: string }[];
};

export const authApi = {
  /** Creates the account (and its XMPP account); 201 with the new user. */
  register: (body: { name: string; username: string; email: string; password: string }) =>
    auth<PublicUser & { email: string }>("/auth/register", body),
  /** Keeps the access token in memory; the refresh token arrives as a cookie. */
  login: (body: { email: string; password: string }) =>
    auth<Tokens>("/auth/login", body).then((tokens) => {
      setTokens(tokens);
      return tokens;
    }),
  refresh,
  logout: () => auth<void>("/auth/logout").finally(() => setTokens(null)),
  userinfo: () => request<UserInfo>("GET", "/userinfo"),
};

// Names don't change during a session, so each profile is fetched once.
// ponytail: no expiry; add one when people can rename themselves.
const profiles = new Map<string, Promise<PublicUser>>();
const remember = (user: PublicUser) => {
  profiles.set(user.id, Promise.resolve(user));
  return user;
};

export const usersApi = {
  get(id: string) {
    let profile = profiles.get(id);
    if (!profile) {
      profile = request<PublicUser>("GET", `/users/${id}`);
      profiles.set(id, profile);
      profile.catch(() => profiles.delete(id)); // retry next time
    }
    return profile;
  },
  /** 404 when nobody has that username. */
  byUsername: (username: string) =>
    request<PublicUser>("GET", `/users?username=${encodeURIComponent(username)}`).then(remember),
};

export const conversationsApi = {
  /** Yours, most recent first. */
  list: () => request<Conversation[]>("GET", "/conversations"),
  get: (id: string) => request<Conversation>("GET", `/conversations/${id}`),
  /** You become its OWNER; `participantIds` are the others (one for a 1:1). */
  create: (body: { title?: string; description?: string; participantIds: string[] }) =>
    request<Conversation>("POST", "/conversations", body),
  updateMetadata: (id: string, body: { title: string | null; description: string | null }) =>
    request<Conversation>("PUT", `/conversations/${id}/metadata`, body),
  updateSettings: (id: string, body: ConversationSettings) =>
    request<Conversation>("PUT", `/conversations/${id}/settings`, body),
  /** Adds the user, or changes their role. */
  putParticipant: (id: string, userId: string, role: Role) =>
    request<Conversation>("PUT", `/conversations/${id}/participants/${userId}`, { role }),
  /** Removes the user; with your own id, leaves the conversation. */
  removeParticipant: (id: string, userId: string) =>
    request<void>("DELETE", `/conversations/${id}/participants/${userId}`),
};

/**
 * HTTP client for vc-api: JSON in and out, errors as RFC 9457 problem
 * details, the access token in memory only, and the refresh token in an
 * HttpOnly cookie (path /auth) the browser sends on its own.
 *
 * A 401 on an authenticated call refreshes the access token once and
 * retries. Refreshes are single-flight: the API rotates refresh tokens and
 * treats a reused one as stolen (it revokes the whole session), so two
 * refreshes must never race.
 */
import { isTauri } from "@tauri-apps/api/core";

import { apiUrl } from "../config/index.ts";

/** In the native app (Android, packaged desktop) calls go through Rust
 * (tauri-plugin-http): its origin, http://tauri.localhost or tauri://localhost,
 * is one vc-api's CORS doesn't allow. The browser (dev, tests) uses fetch. */
const httpFetch: typeof fetch = isTauri() ? (await import("@tauri-apps/plugin-http")).fetch : (...args) => fetch(...args);

export class ApiError extends Error {
  readonly status: number;
  /** Validation messages per request field, e.g. `{ email: ["Email must be valid."] }`. */
  readonly fields: Record<string, string[]>;

  constructor(status: number, message: string, fields: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** POST /auth/login and /auth/refresh (RFC 6749 §5.1, plus the OIDC id_token). */
export type Tokens = { access_token: string; token_type: string; expires_in: number; id_token: string };

/** What the app reads from the access token: the account id, and the XMPP
 * address the token is also the password of. */
export type Claims = { sub: string; jid: string; exp: number; iss: string; sid: string };

let accessToken: string | null = null;
let refreshing: Promise<Tokens> | null = null;

export const setTokens = (tokens: Tokens | null) => {
  accessToken = tokens?.access_token ?? null;
};
export const getAccessToken = () => accessToken;
export const claims = () => (accessToken ? decodeJwt<Claims>(accessToken) : null);

/** A JWT's payload. Not verified: the token comes straight from the API over
 * its own connection, which OIDC Core §3.1.3.7 accepts in place of the
 * signature check. */
export function decodeJwt<T>(jwt: string): T {
  const base64 = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function send<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await httpFetch(apiUrl + path, init);
  } catch {
    throw new ApiError(0, `Can't reach the server at ${apiUrl}.`);
  }
  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T;
  const problem = await response.json().catch(() => ({}));
  const message = problem.detail ?? problem.title ?? `${response.status} ${response.statusText}`;
  throw new ApiError(response.status, message, problem.errors);
}

const jsonInit = (method: string, headers: Record<string, string>, body: unknown): RequestInit =>
  body === undefined
    ? { method, headers }
    : { method, headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) };

/** A public GET (no token), e.g. the signing keys. */
export const getPublic = <T>(path: string) => send<T>(path, { method: "GET" });

/** POST to /auth/*: carries the refresh cookie, and the X-Requested-With
 * header refresh and logout require against CSRF. */
export const auth = <T>(path: string, body?: unknown) =>
  send<T>(path, { ...jsonInit("POST", { "X-Requested-With": "XMLHttpRequest" }, body), credentials: "include" });

/** A new access token from the refresh cookie. */
export function refresh(): Promise<Tokens> {
  refreshing ??= auth<Tokens>("/auth/refresh")
    .then((tokens) => {
      setTokens(tokens);
      return tokens;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** An authenticated call; on 401 it refreshes the access token once and retries. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const call = () => send<T>(path, jsonInit(method, accessToken ? { Authorization: `Bearer ${accessToken}` } : {}, body));
  try {
    return await call();
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    await refresh();
    return call();
  }
}

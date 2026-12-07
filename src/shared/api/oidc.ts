/**
 * OpenID Connect, as vc-api offers it: an ID token with each login and
 * refresh, its signing keys at /.well-known/jwks.json, and /userinfo.
 *
 * The ID token is checked as OIDC Core §3.1.3.7 asks, with WebCrypto: RS256
 * signature by a key in the JWKS, our client id in `aud`, not expired, and
 * the same issuer, subject and session as the access token it came with.
 */
import { decodeJwt, getPublic, type Claims } from "./http.ts";

/** vc-api's client id (TokenService.CLIENT_ID): the ID token's audience. */
const CLIENT_ID = "vc-chat";
/** Clock skew we tolerate between the API and this machine. */
const LEEWAY_SECONDS = 60;

export type IdClaims = {
  iss: string;
  sub: string;
  aud: string | string[];
  exp: number;
  sid: string;
  auth_time: number;
  preferred_username: string;
  email: string;
  email_verified: boolean;
};

type Jwk = JsonWebKey & { kid?: string };
let keys: Promise<Jwk[]> | null = null;
const jwks = (fresh = false) => {
  if (fresh || !keys) keys = getPublic<{ keys: Jwk[] }>("/.well-known/jwks.json").then((set) => set.keys);
  return keys;
};

const bytes = (base64url: string) =>
  Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** The ID token's claims once it checks out; throws saying what didn't. */
export async function verifyIdToken(idToken: string, access: Claims, now = Date.now() / 1000): Promise<IdClaims> {
  const [header64, payload64, signature64] = idToken.split(".");
  const header = decodeJwt<{ alg: string; kid?: string }>(`.${header64}`);
  if (header.alg !== "RS256") throw new Error(`unexpected signing algorithm ${header.alg}`);

  // An unknown kid may be a rotated key: fetch the set once more before giving up.
  const find = (set: Jwk[]) => set.find((k) => k.kid === header.kid) ?? (header.kid ? undefined : set[0]);
  const jwk = find(await jwks()) ?? find(await jwks(true));
  if (!jwk) throw new Error("signed by an unknown key");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signed = new TextEncoder().encode(`${header64}.${payload64}`);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bytes(signature64), signed))) throw new Error("bad signature");

  const claims = decodeJwt<IdClaims>(`.${payload64}`);
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audience.includes(CLIENT_ID)) throw new Error("issued for another client");
  if (claims.exp + LEEWAY_SECONDS < now) throw new Error("expired");
  if (claims.iss !== access.iss || claims.sub !== access.sub || claims.sid !== access.sid)
    throw new Error("does not match the access token");
  return claims;
}

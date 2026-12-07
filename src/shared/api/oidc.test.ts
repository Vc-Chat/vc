import assert from "node:assert/strict";
import test from "node:test";

import { verifyIdToken } from "./oidc.ts";

const b64 = (data: string | Uint8Array) => Buffer.from(data).toString("base64url");
const pair = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
let jwksFetches = 0;
globalThis.fetch = (async (url: string) => {
  assert.ok(url.endsWith("/.well-known/jwks.json"), url);
  jwksFetches++;
  return new Response(JSON.stringify({ keys: [jwk] }));
}) as typeof fetch;

const now = 1_800_000_000;
const access = { sub: "u1", jid: "ana@chat.local", exp: now + 900, iss: "test-issuer", sid: "s1" };
const claims = {
  iss: "test-issuer",
  sub: "u1",
  aud: ["vc-chat"],
  exp: now + 900,
  sid: "s1",
  auth_time: now,
  preferred_username: "ana",
  email: "ana@x.com",
  email_verified: false,
};

async function sign(payload: object, header: object = { alg: "RS256", kid: "k1" }) {
  const unsigned = `${b64(JSON.stringify(header))}.${b64(JSON.stringify(payload))}`;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(unsigned));
  return `${unsigned}.${b64(new Uint8Array(signature))}`;
}

const rejects = (token: Promise<string>, reason: RegExp) =>
  assert.rejects(async () => verifyIdToken(await token, access, now), reason);

test("a token signed by a JWKS key, for us, matching the access token, checks out", async () => {
  const verified = await verifyIdToken(await sign(claims), access, now);
  assert.equal(verified.email, "ana@x.com");
  assert.equal(verified.preferred_username, "ana");
});

test("tampered, foreign, expired or mismatched tokens are refused", async () => {
  const [header, , signature] = (await sign(claims)).split(".");
  const tampered = `${header}.${b64(JSON.stringify({ ...claims, sub: "u2" }))}.${signature}`;
  await rejects(Promise.resolve(tampered), /bad signature/);
  await rejects(sign({ ...claims, aud: ["someone-else"] }), /another client/);
  await rejects(sign({ ...claims, exp: now - 61 }), /expired/);
  await rejects(sign({ ...claims, sid: "other-session" }), /does not match/);
  await rejects(sign(claims, { alg: "none" }), /algorithm none/);
});

test("an unknown key id refetches the key set once, then gives up", async () => {
  const before = jwksFetches;
  await rejects(sign(claims, { alg: "RS256", kid: "rotated-away" }), /unknown key/);
  assert.equal(jwksFetches, before + 1);
});

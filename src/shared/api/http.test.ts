import assert from "node:assert/strict";
import test from "node:test";

import { ApiError, decodeJwt, refresh, request, setTokens } from "./http.ts";

const jwt = (payload: object) =>
  `e30.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.sig`;

/** Stubs fetch with `handler`; returns the requests it saw. */
function stubFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const seen: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return handler(url, init);
  }) as typeof fetch;
  return seen;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

test("a 401 refreshes the token once and retries with the new one", async () => {
  setTokens({ access_token: "old", token_type: "Bearer", expires_in: 1, id_token: "" });
  const seen = stubFetch((url, init) => {
    if (url.endsWith("/auth/refresh")) return json(200, { access_token: "new" });
    const authorized = (init.headers as Record<string, string>).Authorization === "Bearer new";
    return authorized ? json(200, [{ id: "c1" }]) : json(401, { detail: "expired" });
  });

  assert.deepEqual(await request("GET", "/conversations"), [{ id: "c1" }]);
  assert.deepEqual(
    seen.map((r) => r.url.replace(/^.*8082/, "")),
    ["/conversations", "/auth/refresh", "/conversations"],
  );
  const refreshCall = seen[1].init;
  assert.equal(refreshCall.credentials, "include");
  assert.equal((refreshCall.headers as Record<string, string>)["X-Requested-With"], "XMLHttpRequest");
});

test("concurrent refreshes share one request (the API revokes reused refresh tokens)", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const seen = stubFetch(async () => {
    await gate;
    return json(200, { access_token: "t" });
  });
  const both = Promise.all([refresh(), refresh()]);
  release();
  await both;
  assert.equal(seen.length, 1);
});

test("problem details become an ApiError with the field messages", async () => {
  stubFetch(() => json(400, { detail: "Invalid request content.", errors: { email: ["Email must be valid."] } }));
  await assert.rejects(request("POST", "/auth/register", {}), (error: ApiError) => {
    assert.equal(error.status, 400);
    assert.equal(error.message, "Invalid request content.");
    assert.deepEqual(error.fields, { email: ["Email must be valid."] });
    return true;
  });
});

test("decodes JWT payloads as UTF-8", () => {
  assert.deepEqual(decodeJwt(jwt({ jid: "ana@chat.local", name: "Anaïs 🌸" })), {
    jid: "ana@chat.local",
    name: "Anaïs 🌸",
  });
});

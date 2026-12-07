import assert from "node:assert/strict";
import test from "node:test";

import { bareJid, localPart, parseJid } from "./jid.ts";

test("parses and normalizes JIDs", () => {
  assert.deepEqual(parseJid("Bob@LocalHost./phone/A@b"), {
    local: "bob",
    domain: "localhost",
    resource: "phone/A@b",
  });
  assert.deepEqual(parseJid("localhost"), { local: null, domain: "localhost", resource: null });
  assert.equal(bareJid(parseJid("alice@[::1]/pc")!), "alice@[::1]");
  assert.equal(localPart("bob@localhost/phone"), "bob");
});

test("rejects invalid JIDs", () => {
  for (const bad of ["", "@localhost", "alice@", "a b@localhost", "alice@local:host", "alice@localhost/", "a<b@x"]) {
    assert.equal(parseJid(bad), null, bad);
  }
});

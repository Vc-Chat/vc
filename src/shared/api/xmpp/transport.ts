/**
 * Central real-time transport: one XMPP session over WebSocket (RFC 7395).
 *
 * The only module that speaks XMPP or touches the socket. Slices send through
 * `transport` and react to its events (`transport.on`); they never see XML.
 * A WebRTC channel (calls) would sit next to it, emitting on its own bus.
 *
 * Over WebSocket every frame is one complete XML element and TLS comes from
 * wss://, so there is no STARTTLS. Negotiation (RFC 6120 over RFC 7395):
 * <open/> → SASL PLAIN → <open/> again → resource binding → initial presence.
 */
import { xmppWebSocketUrl } from "@/shared/config";
import { createEventBus } from "@/shared/lib/event-bus";
import { bareJid, parseJid, type Jid } from "@/shared/lib/jid";

const NS = {
  framing: "urn:ietf:params:xml:ns:xmpp-framing",
  stream: "http://etherx.jabber.org/streams",
  sasl: "urn:ietf:params:xml:ns:xmpp-sasl",
  bind: "urn:ietf:params:xml:ns:xmpp-bind",
  client: "jabber:client",
};

export type TransportEvents = {
  /** Logged in and bound; `jid` is our full JID. */
  connected: { jid: string };
  /** A chat message from `from` (bare JID). */
  message: { from: string; body: string };
  /** The server bounced a message we sent to `to` (bare JID), e.g. because
   * the contact is offline (`service-unavailable`). */
  undelivered: { to: string; condition: string };
  /** The connection failed or ended; `reason` explains why. */
  closed: { reason: string };
};

const bus = createEventBus<TransportEvents>();
let socket: WebSocket | null = null;

export const transport = {
  on: bus.on,

  /** Opens the session; ends in a `connected` or a `closed` event. */
  connect(jid: Jid, password: string) {
    negotiate(jid, password).then(
      ({ ws, next, bound }) => {
        socket = ws;
        bus.emit("connected", { jid: bound });
        void read(ws, next);
      },
      (error: Error) => bus.emit("closed", { reason: `Could not connect: ${error.message}` }),
    );
  },

  /** Sends a chat message to a bare JID; `false` when there is no session. */
  sendMessage(to: string, body: string) {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(xml("message", { xmlns: NS.client, to, type: "chat" }, xml("body", {}, escape(body))));
    return true;
  },
};

type Next = () => Promise<Element>;

async function negotiate(jid: Jid, password: string) {
  const url = new URL(xmppWebSocketUrl(jid.domain));
  // As in the old client, the password never travels unencrypted, except to
  // this machine (development servers).
  if (url.protocol !== "wss:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error(`${url} is not encrypted (wss://); refusing to send the password`);
  }
  const ws = new WebSocket(url, "xmpp");
  const next = inbox(ws);
  try {
    await opened(ws);
    let features = await openStream(ws, next, jid.domain);

    // ── SASL PLAIN (RFC 6120 §6, RFC 4616): "\0user\0password" in base64.
    const mechanisms = [...features.getElementsByTagNameNS(NS.sasl, "mechanism")];
    if (!mechanisms.some((m) => m.textContent === "PLAIN")) {
      throw new Error("the server does not offer SASL PLAIN");
    }
    ws.send(xml("auth", { xmlns: NS.sasl, mechanism: "PLAIN" }, base64(`\0${jid.local}\0${password}`)));
    const outcome = await next();
    if (!is(outcome, "success", NS.sasl)) {
      // <failure><not-authorized/></failure>: the child tells the reason.
      throw new Error(`authentication refused: ${outcome.firstElementChild?.localName ?? "?"}`);
    }

    // ── Stream restart after SASL (§6.4.6) and resource binding (§7).
    features = await openStream(ws, next, jid.domain);
    if (!features.getElementsByTagNameNS(NS.bind, "bind").length) {
      throw new Error("the server does not offer resource binding");
    }
    const resource = jid.resource ? xml("resource", {}, escape(jid.resource)) : "";
    ws.send(xml("iq", { xmlns: NS.client, type: "set", id: "bind" }, xml("bind", { xmlns: NS.bind }, resource)));
    const result = await next();
    const bound = result.getAttribute("type") === "result" && result.getElementsByTagNameNS(NS.bind, "jid")[0]?.textContent;
    if (!bound) throw new Error("the server refused resource binding");

    // Initial presence (RFC 6121 §4.2): without it the server does not
    // deliver messages addressed to our bare JID.
    ws.send(xml("presence", { xmlns: NS.client }));
    return { ws, next, bound };
  } catch (error) {
    ws.close();
    throw error;
  }
}

/** Turns stanzas into events until the socket closes. */
async function read(ws: WebSocket, next: Next) {
  let reason = "The server closed the connection.";
  try {
    for (let stanza = await next(); !is(stanza, "close", NS.framing); stanza = await next()) {
      receive(stanza);
    }
    ws.send(xml("close", { xmlns: NS.framing })); // answer the server's <close/> (RFC 7395 §3.6)
  } catch (error) {
    reason = `Connection lost: ${(error as Error).message}.`;
  }
  ws.close();
  socket = null;
  bus.emit("closed", { reason });
}

/** Maps an incoming stanza to an event. Conversations are keyed by bare JID,
 * so every connection of a contact lands in the same DM.
 * ponytail: presence is ignored; there is no contact list to show it on yet. */
function receive(stanza: Element) {
  if (!is(stanza, "message", NS.client)) return;
  const from = parseJid(stanza.getAttribute("from") ?? "");
  if (!from) return;
  const peer = bareJid(from);
  if (stanza.getAttribute("type") === "error") {
    // <error type='cancel'><service-unavailable/></error>: the child names the reason.
    const condition = child(stanza, "error")?.firstElementChild?.localName ?? "error";
    return bus.emit("undelivered", { to: peer, condition });
  }
  // Messages without <body/> (typing notifications, receipts...) are not shown.
  const body = child(stanza, "body");
  if (body) bus.emit("message", { from: peer, body: body.textContent ?? "" });
}

/** Sends <open/> and returns the server's <stream:features>, which say what
 * to negotiate next. */
async function openStream(ws: WebSocket, next: Next, domain: string) {
  ws.send(xml("open", { xmlns: NS.framing, to: domain, version: "1.0" }));
  const open = await next();
  if (!is(open, "open", NS.framing)) throw unexpected(open, "<open/>");
  const features = await next();
  if (!is(features, "features", NS.stream)) throw unexpected(features, "<stream:features/>");
  return features;
}

/** Queues the socket's frames as parsed elements behind `next()`, so the
 * negotiation reads top to bottom. `next()` rejects once the socket closes. */
function inbox(ws: WebSocket): Next {
  const frames: Element[] = [];
  let waiting: { resolve: (el: Element) => void; reject: (e: Error) => void } | null = null;
  let closed: Error | null = null;
  ws.onmessage = ({ data }) => {
    const element = new DOMParser().parseFromString(data, "text/xml").documentElement;
    if (waiting) waiting.resolve(element);
    else frames.push(element);
    waiting = null;
  };
  ws.onclose = ({ code }) => {
    closed = new Error(code === 1000 ? "the server closed the connection" : `the socket closed with code ${code}`);
    waiting?.reject(closed);
    waiting = null;
  };
  return () => {
    if (frames.length) return Promise.resolve(frames.shift()!);
    if (closed) return Promise.reject(closed);
    return new Promise((resolve, reject) => (waiting = { resolve, reject }));
  };
}

const opened = (ws: WebSocket) =>
  new Promise<void>((resolve, reject) => {
    ws.addEventListener("open", () => resolve());
    ws.addEventListener("close", () => reject(new Error(`could not reach ${ws.url}`)));
  });

const is = (el: Element, name: string, ns: string) => el.localName === name && el.namespaceURI === ns;

const child = (el: Element, name: string) => [...el.children].find((c) => is(c, name, NS.client));

/** A <stream:error> names its condition; anything else is a protocol mix-up. */
const unexpected = (el: Element, wanted: string) =>
  new Error(
    is(el, "error", NS.stream)
      ? `stream error: ${el.firstElementChild?.localName ?? "?"}`
      : `expected ${wanted}, got <${el.localName}>`,
  );

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** `<name attr="…">children</name>`; `children` is XML, so escape text first. */
function xml(name: string, attrs: Record<string, string>, children = "") {
  const attributes = Object.entries(attrs)
    .map(([key, value]) => ` ${key}="${escape(value)}"`)
    .join("");
  return children ? `<${name}${attributes}>${children}</${name}>` : `<${name}${attributes}/>`;
}

/** Base64 of the UTF-8 bytes (`btoa` alone only takes Latin-1). */
const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

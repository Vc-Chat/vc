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
 * With vc-api, the SASL password is the API's access token.
 *
 * Every conversation is a multi-user chat room (XEP-0045) that vc-api
 * created: we join it under our username and talk in `groupchat` messages.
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
  muc: "http://jabber.org/protocol/muc",
  mucUser: "http://jabber.org/protocol/muc#user",
  /** Ours: "this conversation changed in vc-api", sent through its room. */
  vc: "urn:vc:conversation",
  delay: "urn:xmpp:delay",
};

export type TransportEvents = {
  /** Logged in and bound; `jid` is our full JID. */
  connected: { jid: string };
  /** A message in `room` (bare JID) from the participant `nick`. `mine`: we
   * sent it (history, or another of our devices). `delayed`: replayed history,
   * stamped with when it was really sent. */
  message: { room: string; nick: string; body: string; id: string | null; at: Date; mine: boolean; delayed: boolean };
  /** The room bounced a message we sent, e.g. `forbidden`. */
  undelivered: { room: string; condition: string };
  /** We could not enter the room, e.g. `registration-required` (not a participant). */
  roomError: { room: string; condition: string };
  /** Someone added us to a room and told us through it (XEP-0045 §7.8.2). */
  invited: { room: string };
  /** A participant changed the conversation in vc-api (title, settings, people). */
  changed: { room: string; mine: boolean };
  /** We are out of the room: removed, kicked, banned, or the room is gone. */
  removed: { room: string };
  /** The connection failed or ended; `reason` explains why, null when we
   * ended it ourselves (logout). */
  closed: { reason: string | null };
};

const bus = createEventBus<TransportEvents>();
let socket: WebSocket | null = null;
/** Our nickname in every room: the username, the local part of our JID. */
let nick = "";
/** Set while we close the session ourselves, so it ends without an error. */
let leaving = false;

export const transport = {
  on: bus.on,

  /** Opens the session; ends in a `connected` or a `closed` event. */
  connect(jid: Jid, password: string) {
    negotiate(jid, password).then(
      ({ ws, next, bound }) => {
        socket = ws;
        nick = parseJid(bound)?.local ?? "";
        bus.emit("connected", { jid: bound });
        void read(ws, next);
      },
      (error: Error) => bus.emit("closed", { reason: `Could not connect: ${error.message}` }),
    );
  },

  /** Enters a room (bare JID), asking for its recent history. */
  joinRoom(room: string) {
    const history = xml("x", { xmlns: NS.muc }, xml("history", { maxstanzas: "50" }));
    send(xml("presence", { xmlns: NS.client, to: `${room}/${nick}` }, history));
  },

  /** Sends a message to a room; returns its id (the room echoes it back with
   * the same id), or null when there is no session. */
  sendMessage(room: string, body: string) {
    const id = crypto.randomUUID();
    return send(xml("message", { xmlns: NS.client, to: room, type: "groupchat", id }, xml("body", {}, escape(body)))) ? id : null;
  },

  /** Tells `jid` (bare) about a room they were just made a member of, through
   * the room itself (a mediated invitation, XEP-0045 §7.8.2). */
  invite(room: string, jid: string) {
    send(xml("message", { xmlns: NS.client, to: room }, xml("x", { xmlns: NS.mucUser }, xml("invite", { to: jid }))));
  },

  /** Tells the room's other participants the conversation changed in vc-api,
   * so they fetch it again (a bodyless message: nothing shows in the chat). */
  notifyChanged(room: string) {
    send(xml("message", { xmlns: NS.client, to: room, type: "groupchat" }, xml("changed", { xmlns: NS.vc })));
  },

  /** Ends the session politely (RFC 7395 §3.6); a `closed` event with no reason follows. */
  disconnect() {
    leaving = true;
    if (!send(xml("close", { xmlns: NS.framing }))) leaving = false;
    socket?.close();
  },
};

const send = (stanza: string) => {
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(stanza);
  return true;
};

type Next = () => Promise<Element>;

async function negotiate(jid: Jid, password: string) {
  const url = new URL(xmppWebSocketUrl(jid.domain));
  // As in the old client, the password never travels unencrypted, except to
  // this machine (development servers).
  // 10.0.2.2 is this machine as the Android emulator sees it.
  if (url.protocol !== "wss:" && !["localhost", "127.0.0.1", "[::1]", "10.0.2.2"].includes(url.hostname)) {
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
  let reason: string | null = "The server closed the connection.";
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
  if (leaving) reason = null;
  leaving = false;
  bus.emit("closed", { reason });
}

/** Maps a stanza from a room (`room@conference.domain/nick`) to an event.
 * ponytail: occupant presence (who is in the room) is ignored; nothing shows it yet. */
function receive(stanza: Element) {
  const from = parseJid(stanza.getAttribute("from") ?? "");
  if (!from) return;
  const room = bareJid(from);
  const type = stanza.getAttribute("type");
  // <error type='cancel'><forbidden/></error>: the child names the reason.
  const condition = () => child(stanza, "error")?.firstElementChild?.localName ?? "error";

  if (is(stanza, "presence", NS.client)) {
    if (type === "error") bus.emit("roomError", { room, condition: condition() });
    else if (type === "unavailable" && removedUs(stanza)) bus.emit("removed", { room });
    // Someone else lost their place (they left or were removed): the people changed.
    else if (type === "unavailable" && outCode(stanza)) bus.emit("changed", { room, mine: false });
    return;
  }
  if (!is(stanza, "message", NS.client)) return;
  if (type === "error") return bus.emit("undelivered", { room, condition: condition() });
  if (stanza.getElementsByTagNameNS(NS.mucUser, "invite").length) return bus.emit("invited", { room });
  if (type === "groupchat" && stanza.getElementsByTagNameNS(NS.vc, "changed").length)
    return bus.emit("changed", { room, mine: from.resource === nick });
  // Messages without <body/> (the room subject, typing notifications...) are not shown.
  const body = child(stanza, "body");
  if (type !== "groupchat" || !body) return;
  const stamp = stanza.getElementsByTagNameNS(NS.delay, "delay")[0]?.getAttribute("stamp");
  bus.emit("message", {
    room,
    nick: from.resource ?? "",
    body: body.textContent ?? "",
    id: stanza.getAttribute("id"),
    at: stamp ? new Date(stamp) : new Date(),
    mine: from.resource === nick,
    delayed: Boolean(stamp),
  });
}

/** An "unavailable" presence about us (status 110) that means we are out:
 * affiliation taken away (321), kicked (307), banned (301), or the room
 * destroyed (XEP-0045 §9.2, §10.9). */
function removedUs(presence: Element) {
  if (presence.getElementsByTagNameNS(NS.mucUser, "destroy").length) return true;
  return statusCodes(presence).includes("110") && outCode(presence);
}

const statusCodes = (presence: Element) =>
  [...presence.getElementsByTagNameNS(NS.mucUser, "status")].map((s) => s.getAttribute("code"));

/** 321 affiliation taken away, 307 kicked, 301 banned. */
const outCode = (presence: Element) => statusCodes(presence).some((code) => code === "321" || code === "307" || code === "301");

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

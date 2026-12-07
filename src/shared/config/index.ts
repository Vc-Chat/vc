// `?.`: these modules also load under Node (npm test), where import.meta.env doesn't exist.

/** vc-api base URL (see .env.example). */
export const apiUrl = import.meta.env?.VITE_API_URL || "http://localhost:8082";

/** WebSocket endpoint of the XMPP server (RFC 7395): `VITE_XMPP_WS_URL`, or
 * Prosody's default path on the JID's domain. */
export const xmppWebSocketUrl = (domain: string) =>
  import.meta.env?.VITE_XMPP_WS_URL || `wss://${domain}/xmpp-websocket`;

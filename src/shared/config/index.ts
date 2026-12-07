/** WebSocket endpoint of the XMPP server (RFC 7395): `VITE_XMPP_WS_URL`
 * (see .env.example), or Prosody's default path on the JID's domain. */
export const xmppWebSocketUrl = (domain: string) =>
  import.meta.env.VITE_XMPP_WS_URL || `wss://${domain}/xmpp-websocket`;

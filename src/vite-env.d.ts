/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** XMPP WebSocket endpoint (RFC 7395), e.g. wss://chat.example.com/xmpp-websocket. */
  readonly VITE_XMPP_WS_URL?: string;
}

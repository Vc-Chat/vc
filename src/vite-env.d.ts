/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** vc-api base URL, e.g. http://localhost:8082. */
  readonly VITE_API_URL?: string;
  /** XMPP WebSocket endpoint (RFC 7395), e.g. ws://localhost:5280/ws. */
  readonly VITE_XMPP_WS_URL?: string;
}

import { sessionStore } from "@/entities/session";
import { restoreSession } from "@/features/auth";
import { ChatPage } from "@/pages/chat";
import { LoginPage } from "@/pages/login";

import "./fonts.css";
import "./styles.css";

// A refresh cookie from an earlier session logs straight in.
void restoreSession();

/** Login until the session is online, then the chat. The chat page mounts
 * per session, so each login starts with no conversations. */
export function App() {
  const online = sessionStore.use((s) => s.status === "online");
  return (
    <>
      <LoginPage hidden={online} />
      {online && <ChatPage />}
    </>
  );
}

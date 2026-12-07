import { sessionStore } from "@/entities/session";
import { transport } from "@/shared/api/xmpp";
import { parseJid } from "@/shared/lib/jid";

/** Validates the login form and starts the session; returns the validation
 * error, if any. The outcome arrives as a session change. */
export function logIn(jidText: string, password: string): string | null {
  const jid = parseJid(jidText.trim());
  if (!jid?.local) return "Invalid JID: use the user@domain format.";
  if (!password) return "Enter your password.";
  sessionStore.set({ status: "connecting", error: null });
  transport.connect(jid, password);
  return null;
}

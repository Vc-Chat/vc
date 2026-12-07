import { sessionStore } from "@/entities/session";
import { ApiError, authApi, claims, getAccessToken } from "@/shared/api";
import { transport } from "@/shared/api/xmpp";
import { parseJid } from "@/shared/lib/jid";

/** What went wrong, for the form: per field, or for the whole form. */
export type Problem = { form?: string; fields: Record<string, string> };

/** vc-api answers with RFC 9457 problem details; field errors go next to
 * their inputs, anything else above the button. */
function problemOf(error: unknown): Problem {
  if (!(error instanceof ApiError)) return { form: String(error), fields: {} };
  const fields = Object.fromEntries(Object.entries(error.fields).map(([field, messages]) => [field, messages[0]]));
  return Object.keys(fields).length ? { fields } : { form: error.message, fields: {} };
}

/** The access token is also the XMPP password of the JID in its `jid` claim;
 * the outcome arrives as a session change. */
function connectXmpp() {
  const jid = parseJid(claims()?.jid ?? "");
  if (!jid?.local) {
    sessionStore.set({ status: "offline", error: "The server's token carries no chat address." });
    return;
  }
  sessionStore.set({ status: "connecting", error: null });
  transport.connect(jid, getAccessToken()!);
}

export async function logIn(email: string, password: string): Promise<Problem | null> {
  const fields: Record<string, string> = {};
  if (!email.trim()) fields.email = "Enter your email.";
  if (!password) fields.password = "Enter your password.";
  if (Object.keys(fields).length) return { fields };

  sessionStore.set({ status: "connecting", error: null });
  try {
    await authApi.login({ email: email.trim(), password });
  } catch (error) {
    sessionStore.set({ status: "offline" });
    return problemOf(error);
  }
  connectXmpp();
  return null;
}

/** Creates the account, then logs in with it. */
export async function register(form: { name: string; email: string; username: string; password: string }) {
  sessionStore.set({ status: "connecting", error: null });
  try {
    // Exactly vc-api's RegisterDto: name, username, email, password.
    await authApi.register({
      name: form.name.trim(),
      username: form.username.trim(),
      email: form.email.trim(),
      password: form.password,
    });
  } catch (error) {
    sessionStore.set({ status: "offline" });
    return problemOf(error);
  }
  return logIn(form.email, form.password);
}

let restored = false;

/** At startup: a still-valid refresh cookie logs straight in. Runs once,
 * since a second refresh would reuse a rotated token and end the session. */
export async function restoreSession() {
  if (restored) return;
  restored = true;
  try {
    await authApi.refresh();
  } catch {
    sessionStore.set({ status: "offline" }); // no session: the login form, without an error
    return;
  }
  connectXmpp();
}

/** Ends the API session (and its refresh cookie) and the chat connection. */
export async function logOut() {
  const ended = authApi.logout().catch(() => {}); // offline: the cookie expires on its own
  transport.disconnect();
  await ended;
}

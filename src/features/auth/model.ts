import { sessionStore } from "@/entities/session";
import { ApiError, authApi, claims, getAccessToken, verifyIdToken } from "@/shared/api";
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

/** Checks the ID token that came with a login or refresh (shared/api/oidc.ts).
 * One that doesn't check out ends the session, on the API too, so no refresh
 * cookie outlives it. */
async function checkIdentity(idToken: string): Promise<string | null> {
  try {
    await verifyIdToken(idToken, claims()!);
    return null;
  } catch (error) {
    await authApi.logout().catch(() => {});
    return `Couldn't verify your identity token: ${(error as Error).message}.`;
  }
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
  let idToken: string;
  try {
    idToken = (await authApi.login({ email: email.trim(), password })).id_token;
  } catch (error) {
    sessionStore.set({ status: "offline" });
    return problemOf(error);
  }
  const problem = await checkIdentity(idToken);
  if (problem) {
    sessionStore.set({ status: "offline" });
    return { form: problem, fields: {} };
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
  let idToken: string;
  try {
    idToken = (await authApi.refresh()).id_token;
  } catch {
    sessionStore.set({ status: "offline" }); // no session: the login form, without an error
    return;
  }
  const problem = await checkIdentity(idToken);
  if (problem) return sessionStore.set({ status: "offline", error: problem });
  connectXmpp();
}

/** Ends the API session (and its refresh cookie) and the chat connection. */
export async function logOut() {
  const ended = authApi.logout().catch(() => {}); // offline: the cookie expires on its own
  transport.disconnect();
  await ended;
}

import { claims, usersApi } from "@/shared/api";
import { transport } from "@/shared/api/xmpp";
import { localPart } from "@/shared/lib/jid";
import { createStore } from "@/shared/lib/store";

export type Me = {
  /** Account id in vc-api (the token's `sub`). */
  id: string;
  /** Our full XMPP address while online. */
  jid: string;
  username: string;
  /** Display name, from the profile; null until it loads. */
  name: string | null;
};

type Session = {
  /** `restoring`: checking the refresh cookie at startup, before anything shows. */
  status: "restoring" | "offline" | "connecting" | "online";
  me: Me | null;
  /** Why the last attempt or session ended, for the login screen. */
  error: string | null;
};

export const sessionStore = createStore<Session>({ status: "restoring", me: null, error: null });

transport.on("connected", ({ jid }) => {
  const id = claims()?.sub ?? "";
  sessionStore.set({ status: "online", error: null, me: { id, jid, username: localPart(jid), name: null } });
  usersApi
    .get(id)
    .then(({ name }) => sessionStore.set((s) => (s.me?.id === id ? { ...s, me: { ...s.me, name } } : s)))
    .catch(() => {}); // the username is shown meanwhile
});
transport.on("closed", ({ reason }) => sessionStore.set({ status: "offline", me: null, error: reason }));

import { transport } from "@/shared/api/xmpp";
import { createStore } from "@/shared/lib/store";

type Session = {
  status: "offline" | "connecting" | "online";
  /** Our full JID while online. */
  me: string | null;
  /** Why the last attempt or session ended, for the login screen. */
  error: string | null;
};

export const sessionStore = createStore<Session>({ status: "offline", me: null, error: null });

transport.on("connected", ({ jid }) => sessionStore.set({ status: "online", me: jid, error: null }));
transport.on("closed", ({ reason }) => sessionStore.set({ status: "offline", me: null, error: reason }));

import { transport } from "@/shared/api/xmpp";
import { createStore } from "@/shared/lib/store";

export type Message = {
  id: number;
  /** Ours (right, accent), theirs (left, gray) or a system note. */
  kind: "mine" | "theirs" | "system";
  text: string;
  at: Date;
};

export type Conversation = { jid: string; messages: Message[]; unread: boolean };

type State = {
  /** Bare JIDs, newest conversation first, as the "Newest" pill says. */
  order: string[];
  byJid: Record<string, Conversation>;
  /** Bare JID of the conversation on screen. */
  current: string | null;
};

const empty: State = { order: [], byJid: {}, current: null };
export const conversationStore = createStore<State>(empty);

let nextId = 0;
const message = (kind: Message["kind"], text: string): Message => ({ id: nextId++, kind, text, at: new Date() });

/** `state` with `jid`'s conversation changed by `change`, created on first use. */
function upsert(state: State, jid: string, change: (c: Conversation) => Conversation): State {
  const existing = state.byJid[jid];
  return {
    ...state,
    order: existing ? state.order : [jid, ...state.order],
    byJid: { ...state.byJid, [jid]: change(existing ?? { jid, messages: [], unread: false }) },
  };
}

/** Puts the conversation with `jid` on screen, creating it on first use. */
export function openConversation(jid: string) {
  conversationStore.set((s) => ({ ...upsert(s, jid, (c) => ({ ...c, unread: false })), current: jid }));
}

/** Back to the list on phones, where the list and the chat take turns. */
export function closeConversation() {
  conversationStore.set({ current: null });
}

/** Shows a message we sent. */
export function addOwnMessage(jid: string, text: string) {
  conversationStore.set((s) => upsert(s, jid, (c) => ({ ...c, messages: [...c.messages, message("mine", text)] })));
}

transport.on("message", ({ from, body }) =>
  conversationStore.set((s) =>
    upsert(s, from, (c) => ({ ...c, messages: [...c.messages, message("theirs", body)], unread: s.current !== from })),
  ),
);

transport.on("undelivered", ({ to, condition }) => {
  const note = message("system", `Message not delivered (${condition}): ${to} is offline or does not exist.`);
  conversationStore.set((s) => upsert(s, to, (c) => ({ ...c, messages: [...c.messages, note] })));
});

// A new session starts with no conversations, as the old client did.
transport.on("closed", () => conversationStore.set(empty));

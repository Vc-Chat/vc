import { claims, conversationsApi, usersApi, type Conversation as ApiConversation } from "@/shared/api";
import { transport } from "@/shared/api/xmpp";
import { createStore } from "@/shared/lib/store";

export type Message = {
  id: string;
  /** Ours (right, accent), theirs (left, gray) or a system note. */
  kind: "mine" | "theirs" | "system";
  text: string;
  at: Date;
  /** Who sent it: their username (the room nickname). */
  from?: string;
};

export type Conversation = {
  /** The XMPP room, bare JID: the key everything else uses. */
  jid: string;
  /** vc-api id, for its routes. */
  id: string;
  /** The title, or else the other participants' names. */
  name: string;
  /** Account ids of the other participants. */
  others: string[];
  messages: Message[];
  unread: boolean;
};

type State = {
  /** Room JIDs, most recent conversation first, as the "Newest" pill says. */
  order: string[];
  byJid: Record<string, Conversation>;
  /** Room JID of the conversation on screen. */
  current: string | null;
  /** Loading the list failed: why. */
  error: string | null;
};

const empty: State = { order: [], byJid: {}, current: null, error: null };
export const conversationStore = createStore<State>(empty);

const message = (kind: Message["kind"], text: string, extra: Partial<Message> = {}): Message => ({
  id: crypto.randomUUID(),
  kind,
  text,
  at: new Date(),
  ...extra,
});

/** `state` with `jid`'s conversation changed by `change`; unknown rooms are left alone. */
function update(state: State, jid: string, change: (c: Conversation) => Conversation): State {
  const conversation = state.byJid[jid];
  return conversation ? { ...state, byJid: { ...state.byJid, [jid]: change(conversation) } } : state;
}

/** Adds a conversation from vc-api (on top of the list, unless it is there
 * already), enters its room and looks up the names it needs. */
export function addConversation(dto: ApiConversation) {
  const jid = dto.jid.toLowerCase();
  const me = claims()?.sub;
  const others = dto.participants.map((p) => p.userId).filter((id) => id !== me);
  conversationStore.set((s) => {
    const known = s.byJid[jid] as Conversation | undefined;
    const conversation = { jid, id: dto.id, others, name: dto.title || "…", messages: known?.messages ?? [], unread: known?.unread ?? false };
    return { ...s, order: known ? s.order : [jid, ...s.order], byJid: { ...s.byJid, [jid]: conversation } };
  });
  transport.joinRoom(jid);
  if (!dto.title) {
    Promise.all(others.map((id) => usersApi.get(id)))
      .then((users) => {
        const name = users.map((u) => u.name).join(", ") || "Just you";
        conversationStore.set((s) => update(s, jid, (c) => ({ ...c, name })));
      })
      .catch(() => conversationStore.set((s) => update(s, jid, (c) => ({ ...c, name: "Conversation" }))));
  }
}

/** Puts the conversation on screen. */
export function openConversation(jid: string) {
  conversationStore.set((s) => ({ ...update(s, jid, (c) => ({ ...c, unread: false })), current: jid }));
}

/** Back to the list on phones, where the list and the chat take turns. */
export function closeConversation() {
  conversationStore.set({ current: null });
}

/** Shows a message we sent right away; `id` matches the room's echo of it. */
export function addOwnMessage(jid: string, text: string, id: string) {
  conversationStore.set((s) => update(s, jid, (c) => ({ ...c, messages: [...c.messages, message("mine", text, { id })] })));
}

// Online: our conversations from vc-api, oldest added first so the most
// recent ends on top.
transport.on("connected", () => {
  conversationsApi.list().then(
    (list) => [...list].reverse().forEach(addConversation),
    (error: Error) => conversationStore.set({ error: `Couldn't load your conversations: ${error.message}` }),
  );
});

transport.on("message", ({ room, nick, body, id, at, mine, delayed }) =>
  conversationStore.set((s) => {
    // The room echoes our own messages back: we already show them.
    if (id && s.byJid[room]?.messages.some((m) => m.id === id)) return s;
    const received = message(mine ? "mine" : "theirs", body, { at, from: nick, ...(id && { id }) });
    // Replayed history doesn't count as unread.
    const unread = !mine && !delayed && s.current !== room;
    return update(s, room, (c) => ({ ...c, messages: [...c.messages, received], unread: c.unread || unread }));
  }),
);

// Added to a conversation while online: its owner invited us through the
// room, whose local part is the conversation's id in vc-api.
transport.on("invited", ({ room }) => {
  if (conversationStore.get().byJid[room]) return;
  conversationsApi.get(room.split("@")[0]).then(addConversation, () => {}); // not ours (anymore): ignore it
});

transport.on("undelivered", ({ room, condition }) => {
  const note = message("system", `Message not delivered (${condition}).`);
  conversationStore.set((s) => update(s, room, (c) => ({ ...c, messages: [...c.messages, note] })));
});

transport.on("roomError", ({ room, condition }) => {
  const note = message("system", `Couldn't enter this conversation (${condition}).`);
  conversationStore.set((s) => update(s, room, (c) => ({ ...c, messages: [...c.messages, note] })));
});

// A new session starts with no conversations.
transport.on("closed", () => conversationStore.set(empty));

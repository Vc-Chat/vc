import { addConversation, conversationStore, openConversation } from "@/entities/conversation";
import { ApiError, claims, conversationsApi, usersApi } from "@/shared/api";
import { transport } from "@/shared/api/xmpp";
import { createStore } from "@/shared/lib/store";

/** The search is revealed by buttons in the rail and in the sidebar;
 * `focusRequests` lets a click re-focus it when it is already open. */
export const searchStore = createStore({ open: false, focusRequests: 0 });

export const openSearch = () => searchStore.set((s) => ({ open: true, focusRequests: s.focusRequests + 1 }));

/** Opens the 1:1 conversation with `@username`, creating it in vc-api the
 * first time. Returns what went wrong, or null. */
export async function startConversation(input: string): Promise<string | null> {
  const username = input.trim().replace(/^@/, "");
  // Same rule as vc-api's RegisterDto.
  if (!/^[A-Za-z0-9_.]{3,15}$/.test(username)) return "Usernames have 3-15 letters, digits, '_' or '.'.";
  try {
    const user = await usersApi.byUsername(username);
    if (user.id === claims()?.sub) return "That's you!";
    const existing = Object.values(conversationStore.get().byJid).find(
      (c) => c.others.length === 1 && c.others[0] === user.id,
    );
    if (existing) {
      openConversation(existing.jid);
      return null;
    }
    const created = await conversationsApi.create({ participantIds: [user.id] });
    const room = created.jid.toLowerCase();
    addConversation(created);
    // vc-api made them a member; the invitation tells their client right away.
    transport.invite(room, `${user.username}@${claims()!.jid.split("@")[1]}`);
    openConversation(room);
    return null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return `Nobody goes by @${username}.`;
    return (error as Error).message;
  }
}

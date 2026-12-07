import { applyConversation, removeConversation, type Conversation } from "@/entities/conversation";
import { ApiError, claims, conversationsApi, usersApi, type Conversation as ApiConversation } from "@/shared/api";
import { transport } from "@/shared/api/xmpp";

/** What went wrong, in vc-api's words, or null. */
type Outcome = Promise<string | null>;

/** Runs a change on vc-api, takes in the conversation it answers with, and
 * tells the room so the other participants fetch it too. */
async function change(conversation: Conversation, call: () => Promise<ApiConversation>): Outcome {
  try {
    applyConversation(await call());
    transport.notifyChanged(conversation.jid);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

/** The conversation as vc-api has it now (roles and settings can change elsewhere). */
export const refresh = (conversation: Conversation) =>
  conversationsApi.get(conversation.id).then(applyConversation, () => removeConversation(conversation.jid));

/** Title and description; empty clears them (the name falls back to the people in it). */
export const saveInfo = (conversation: Conversation, title: string, description: string) =>
  change(conversation, () =>
    conversationsApi.updateMetadata(conversation.id, { title: title.trim() || null, description: description.trim() || null }),
  );

export const saveSettings = (conversation: Conversation, settings: ApiConversation["settings"]) =>
  change(conversation, () => conversationsApi.updateSettings(conversation.id, settings));

export const setRole = (conversation: Conversation, userId: string, role: "OWNER" | "MEMBER") =>
  change(conversation, () => conversationsApi.putParticipant(conversation.id, userId, role));

export const removePerson = (conversation: Conversation, userId: string) =>
  change(conversation, async () => {
    await conversationsApi.removeParticipant(conversation.id, userId);
    return conversationsApi.get(conversation.id);
  });

/** Adds someone by username, and invites them through the room so their app shows it at once. */
export async function addPerson(conversation: Conversation, input: string): Outcome {
  const username = input.trim().replace(/^@/, "");
  if (!username) return "Type a username.";
  try {
    const user = await usersApi.byUsername(username);
    if (conversation.meta.participants.some((p) => p.userId === user.id)) return `@${user.username} is already here.`;
    const problem = await change(conversation, () => conversationsApi.putParticipant(conversation.id, user.id, "MEMBER"));
    if (!problem) transport.invite(conversation.jid, `${user.username}@${claims()!.jid.split("@")[1]}`);
    return problem;
  } catch (error) {
    return error instanceof ApiError && error.status === 404 ? `Nobody goes by @${username}.` : (error as Error).message;
  }
}

/** Leaves the conversation. ejabberd takes us out of the room, which tells the others. */
export async function leave(conversation: Conversation): Outcome {
  try {
    await conversationsApi.removeParticipant(conversation.id, claims()!.sub);
    removeConversation(conversation.jid);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

import { addCommunity, dropCommunity, reloadCommunity } from "@/entities/community";
import { ApiError, communitiesApi, type Channel, type Permission } from "@/shared/api";

/** What went wrong, in vc-api's words, or null. */
export type Outcome = Promise<string | null>;

const message = (error: unknown) => (error as Error).message;

/** Runs a call on vc-api, then shows the community as it now is. */
async function change(id: string, call: () => Promise<unknown>): Outcome {
  try {
    await call();
    await reloadCommunity(id);
    return null;
  } catch (error) {
    return message(error);
  }
}

export async function createCommunity(name: string): Outcome {
  if (!name.trim()) return "Give it a name.";
  try {
    const created = await communitiesApi.create(name.trim());
    await addCommunity(created);
    return null;
  } catch (error) {
    return message(error);
  }
}

export async function joinCommunity(input: string): Outcome {
  // A pasted link works too: the code is its last part.
  const code = input.trim().split("/").pop() ?? "";
  if (!code) return "Paste an invite code.";
  try {
    await addCommunity(await communitiesApi.join(code));
    return null;
  } catch (error) {
    return error instanceof ApiError && error.status === 404 ? "That invite doesn't exist or has expired." : message(error);
  }
}

export const updateCommunity = (id: string, body: { name?: string; memberPermissions?: Permission[] }) =>
  change(id, () => communitiesApi.update(id, body));

/** Leaving (members) and deleting (the owner) both take it off the list. */
async function away(id: string, call: () => Promise<void>): Outcome {
  try {
    await call();
    dropCommunity(id);
    return null;
  } catch (error) {
    return message(error);
  }
}
export const leaveCommunity = (id: string) => away(id, () => communitiesApi.leave(id));
export const deleteCommunity = (id: string) => away(id, () => communitiesApi.remove(id));

export const createCategory = (id: string, name: string) => change(id, () => communitiesApi.createCategory(id, name.trim()));
export const deleteCategory = (id: string, categoryId: string) => change(id, () => communitiesApi.deleteCategory(id, categoryId));
export const createChannel = (id: string, name: string, type: Channel["type"], categoryId: string | null) =>
  change(id, () => communitiesApi.createChannel(id, { name: name.trim(), type, categoryId }));
export const deleteChannel = (id: string, channelId: string) => change(id, () => communitiesApi.deleteChannel(id, channelId));

export const createRole = (id: string, name: string, permissions: Permission[]) =>
  change(id, () => communitiesApi.createRole(id, { name: name.trim(), permissions }));
export const updateRole = (id: string, roleId: string, body: { name?: string; position?: number; permissions?: Permission[] }) =>
  change(id, () => communitiesApi.updateRole(id, roleId, body));
export const deleteRole = (id: string, roleId: string) => change(id, () => communitiesApi.deleteRole(id, roleId));

export const giveRole = (id: string, accountId: string, roleId: string) => change(id, () => communitiesApi.giveRole(id, accountId, roleId));
export const takeRole = (id: string, accountId: string, roleId: string) => change(id, () => communitiesApi.takeRole(id, accountId, roleId));
export const kick = (id: string, accountId: string) => change(id, () => communitiesApi.kick(id, accountId));
export const ban = (id: string, accountId: string, reason: string) => change(id, () => communitiesApi.ban(id, accountId, reason.trim() || undefined));
export const unban = (id: string, accountId: string) => change(id, () => communitiesApi.unban(id, accountId));

export const revokeInvite = (id: string, code: string) => change(id, () => communitiesApi.revokeInvite(id, code));

import { ApiError, communitiesApi, type Community, type CommunitySummary, type Member, type Permission } from "@/shared/api";
import { transport } from "@/shared/api/xmpp";
import { createStore } from "@/shared/lib/store";

type State = {
  /** Mine, in vc-api's order. */
  list: CommunitySummary[];
  /** The community on screen; null is Home (direct messages). */
  current: string | null;
  /** The channel picked in it. */
  channel: string | null;
  details: Record<string, Community>;
  members: Record<string, Member[]>;
  error: string | null;
};

const empty: State = { list: [], current: null, channel: null, details: {}, members: {}, error: null };
export const communityStore = createStore<State>(empty);

/** May I do this here? ADMINISTRATOR counts as every permission, as in vc-api. */
export const can = (community: Community, permission: Permission) =>
  community.myPermissions.includes("ADMINISTRATOR") || community.myPermissions.includes(permission);

/** Drops a community we are no longer in (left, kicked, banned, deleted). */
export function dropCommunity(id: string) {
  communityStore.set((s) => {
    const { [id]: _details, ...details } = s.details;
    const { [id]: _members, ...members } = s.members;
    const away = s.current === id;
    return { ...s, details, members, list: s.list.filter((c) => c.id !== id), current: away ? null : s.current, channel: away ? null : s.channel };
  });
}

/** Fetches a community's structure and members again; a 404 means we are out of it. */
export async function reloadCommunity(id: string) {
  try {
    const [details, members] = await Promise.all([communitiesApi.get(id), communitiesApi.members(id)]);
    communityStore.set((s) => ({
      ...s,
      error: null,
      details: { ...s.details, [id]: details },
      members: { ...s.members, [id]: members },
      list: s.list.map((c) => (c.id === id ? { id, name: details.name, ownerId: details.ownerId } : c)),
      // A channel deleted meanwhile is no longer picked.
      channel: s.current === id && !details.channels.some((ch) => ch.id === s.channel) ? null : s.channel,
    }));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) dropCommunity(id);
    else communityStore.set({ error: (error as Error).message });
  }
}

/** Puts a community on screen, fresh from vc-api (nothing pushes its changes to us). */
export function openCommunity(id: string) {
  communityStore.set({ current: id, channel: null });
  return reloadCommunity(id);
}

export const goHome = () => communityStore.set({ current: null, channel: null });
export const pickChannel = (channel: string | null) => communityStore.set({ channel });

/** A community we just created or joined: on the list, and on screen. */
export function addCommunity(summary: CommunitySummary) {
  communityStore.set((s) => ({ ...s, list: s.list.some((c) => c.id === summary.id) ? s.list : [...s.list, summary] }));
  return openCommunity(summary.id);
}

/** My communities from vc-api; one I'm no longer in leaves the screen too. */
function loadList() {
  return communitiesApi.mine().then(
    (list) =>
      communityStore.set((s) => {
        const stays = list.some((c) => c.id === s.current);
        return { ...s, list, error: null, current: stays ? s.current : null, channel: stays ? s.channel : null };
      }),
    (error: Error) => communityStore.set({ error: `Couldn't load your communities: ${error.message}` }),
  );
}

let online = false;
transport.on("connected", () => {
  online = true;
  void loadList();
});
transport.on("closed", () => {
  online = false;
  communityStore.set(empty);
});
// Nothing pushes community changes to us (renames, removals, deletions):
// catch up whenever the app comes back to the front.
document.addEventListener("visibilitychange", () => {
  if (online && document.visibilityState === "visible") void loadList();
});

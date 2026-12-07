import { createStore } from "@/shared/lib/store";

/** The JID search is revealed by buttons in the rail and in the sidebar;
 * `focusRequests` lets a click re-focus it when it is already open. */
export const searchStore = createStore({ open: false, focusRequests: 0 });

export const openSearch = () => searchStore.set((s) => ({ open: true, focusRequests: s.focusRequests + 1 }));

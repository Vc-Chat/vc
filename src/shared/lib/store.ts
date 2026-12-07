import { useSyncExternalStore } from "react";

/**
 * Minimal external store for a slice's state: changed from anywhere (event
 * handlers, actions), read in components through `use`.
 *
 * ponytail: no zustand/redux; switch if devtools or middleware are needed.
 */
export function createStore<State extends object>(initial: State) {
  let state = initial;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    get: () => state,
    /** Merges `update` into the state, or replaces it with `update(state)`. */
    set(update: Partial<State> | ((state: State) => State)) {
      state = typeof update === "function" ? update(state) : { ...state, ...update };
      listeners.forEach((listener) => listener());
    },
    /** Re-renders the component when `select(state)` changes. `select` must
     * return parts of the state, not new objects, or React loops forever. */
    use: <T>(select: (state: State) => T) => useSyncExternalStore(subscribe, () => select(state)),
  };
}

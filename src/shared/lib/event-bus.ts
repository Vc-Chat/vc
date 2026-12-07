/**
 * Typed publish/subscribe, the spine of the event-driven architecture:
 * producers (the real-time transport) emit, slices (entities, features)
 * subscribe and never call each other directly.
 */
export function createEventBus<Events extends Record<string, unknown>>() {
  const handlers: { [K in keyof Events]?: Set<(payload: Events[K]) => void> } = {};
  return {
    /** Subscribes `handler` to `type`; returns the unsubscribe function. */
    on<K extends keyof Events>(type: K, handler: (payload: Events[K]) => void) {
      (handlers[type] ??= new Set()).add(handler);
      return () => {
        handlers[type]?.delete(handler);
      };
    },
    emit<K extends keyof Events>(type: K, payload: Events[K]) {
      handlers[type]?.forEach((handler) => handler(payload));
    },
  };
}

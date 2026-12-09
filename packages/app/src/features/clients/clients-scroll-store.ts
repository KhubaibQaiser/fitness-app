export type ClientsScroll = { top: number; height: number; client: number };

/**
 * The list's scroll state outside React state, so a scroll frame re-renders the scrubber alone and not
 * every row.
 */
export const createClientsScrollStore = () => {
  let now: ClientsScroll = { top: 0, height: 0, client: 0 };
  const listeners = new Set<() => void>();
  return {
    get: () => now,
    set: (next: ClientsScroll) => {
      now = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export type ClientsScrollStore = ReturnType<typeof createClientsScrollStore>;

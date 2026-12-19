/** Native: no keyboard roster keys (design.md 8.2 is web; 8.3 on the phone apps). Web: `use-clients-keys.ts`. */
export const useClientsKeys = (_keys: unknown): void => undefined;

/** Native: no roster column to be inside; the client page asks this on web only. */
export const clientsInColumn = (_target: EventTarget | null): boolean => false;

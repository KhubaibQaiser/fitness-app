/** Native: no keyboard row keys (design.md 8.2 is web). Web: `use-inbox-keys.ts`. */
export const useInboxKeys = (_keys: {
  enabled: boolean;
  ids: readonly string[];
  onRow: (id: string) => void;
}): void => undefined;

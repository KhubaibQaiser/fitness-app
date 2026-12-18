/**
 * The pull-to-refresh spinner's tint. Web has no pull gesture (AppScreen draws no refresh control there), so
 * it needs none and reads no theme; phones: `use-refresh-tint.native.ts`.
 */
export const useRefreshTint = (): string | undefined => undefined;

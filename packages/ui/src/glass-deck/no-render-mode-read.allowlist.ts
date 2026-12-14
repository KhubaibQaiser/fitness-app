/**
 * Web files that may read the theme mode while drawing, permanently (ADR-0028 Decision 5.3). Keys are repo-root
 * paths. Every entry needs a reason the owner can read; add one only with the owner's yes.
 */
export const ALLOWLIST: Readonly<Record<string, string>> = {
  'packages/app/src/features/account/use-account-screen.ts':
    'The theme preference picker (System, Light, Dark). The screen draws after mount (React two-pass), so it is not in the server HTML and cannot mismatch.',
  'packages/app/src/features/auth/use-auth-theme-toggle.ts':
    'The sign-in theme toggle (icon, name, press). It mounts only after the stage leaves its first sky-only render (React two-pass), so it is not in the server HTML and cannot mismatch. The signed-out 404 (not-found-deck-screen.tsx) mounts it only after `mounted` (useState(false) in use-not-found-screen.ts) becomes true.',
  'packages/app/src/features/settings/index.tsx':
    'Phone-only screen: it never renders in the static web shell, so there is no server HTML to match.',
  'packages/ui/src/glass-deck/use-glass-deck-mode.ts':
    'Defines useGlassDeckMode, the hook every other file is banned from calling in web code.',
};

import type { GdIconName } from '@gymos/ui';

/** The icon the toggle shows for a theme, what pressing it says, and the theme it switches to. */
export const authThemeToggleState = (
  mode: 'light' | 'dark',
): { icon: Extract<GdIconName, 'sun' | 'moon'>; name: string; next: 'light' | 'dark' } =>
  mode === 'light'
    ? { icon: 'sun', name: 'Switch to dark theme', next: 'dark' }
    : { icon: 'moon', name: 'Switch to light theme', next: 'light' };

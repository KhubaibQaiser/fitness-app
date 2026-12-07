'use client';

import { useSafeAreaInsets, useThemeMode } from '@gymos/platform';
import { AUTH, authThemeInset } from './auth-spec';
import { authThemeToggleState } from './auth-theme-spec';
import { useAuthLook } from './use-auth-look';

/**
 * The theme toggle's state and place (PR A5). The icon shows the theme in use and the name says what a press
 * does; a press sets the app's own theme setting, so the choice carries past sign-in. The place is the
 * window's top right corner, the layout's gutter plus any safe area, whatever the brand and the panel do.
 */
export const useAuthThemeToggle = () => {
  const { mode, setMode } = useThemeMode();
  const insets = useSafeAreaInsets();
  const { c, breakpoint } = useAuthLook();
  const state = authThemeToggleState(mode);
  const inset = authThemeInset(breakpoint);
  return {
    ...state,
    color: c.ink,
    size: AUTH.theme.size,
    place: { top: insets.top + inset, end: insets.right + inset },
    press: () => setMode(state.next),
  };
};

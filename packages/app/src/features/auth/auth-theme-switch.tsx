'use client';

import { useThemeMode } from '@gymos/platform';
import { GdSegmented } from '../../glass-deck/gd-segmented';

const ITEMS = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
] as const;

/**
 * The light and dark switch (auth design.md 5.6, O201): the shared segmented control on far glass, the
 * pressed button showing the theme in use. It changes the app's own theme setting, so the choice carries
 * past sign-in.
 */
export const AuthThemeSwitch = () => {
  const { mode, setMode } = useThemeMode();
  return (
    <GdSegmented
      label="Theme"
      variant="switch"
      items={ITEMS}
      value={mode}
      onChange={(id) => setMode(id === 'dark' ? 'dark' : 'light')}
    />
  );
};

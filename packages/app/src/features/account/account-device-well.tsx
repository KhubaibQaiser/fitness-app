'use client';

import { GdWellSection } from '../../glass-deck/gd-well-section';
import { AccountSettingRow } from './account-setting-row';
import type { AccountModel } from './use-account-screen';

/**
 * This device (Account 5.14): the app's theme preference (System, Light, Dark; the same one the sign-in
 * screens' round button flips) and the "Solid bars" preference as Surfaces. Both are kept on the device, so
 * they work while loading, on error and offline.
 */
export const AccountDeviceWell = ({ m }: { m: AccountModel }) => {
  const size = { desktop: m.desktop, narrow: m.narrow, tiny: m.tiny };
  return (
    <GdWellSection icon="today" title="This device">
      <AccountSettingRow
        name="Appearance"
        items={[
          { id: 'system', label: 'System' },
          { id: 'light', label: 'Light' },
          { id: 'dark', label: 'Dark' },
        ]}
        value={m.appearance}
        onChange={m.setAppearance}
        size={size}
      />
      <AccountSettingRow
        name="Surfaces"
        small="Solid turns the glass off."
        items={[
          { id: 'glass', label: 'Glass' },
          { id: 'solid', label: 'Solid' },
        ]}
        value={m.surfaces}
        onChange={m.setSurfaces}
        size={size}
      />
    </GdWellSection>
  );
};

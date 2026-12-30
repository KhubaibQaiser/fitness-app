'use client';

import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import type { AccountDeviceModel } from '../../use-account-screen';
import { useAccountToastRows } from '../../use-account-toast-rows';
import { AccountSettingRow } from '../account-setting-row/account-setting-row';

const ON_OFF = [
  { id: 'on', label: 'On' },
  { id: 'off', label: 'Off' },
];

/**
 * This device (Account 5.14): the app's theme preference (System, Light, Dark; the same one the sign-in
 * screens' round button flips) and the "Solid bars" preference as Surfaces. Both are kept on the device, so
 * they work while loading, on error and offline.
 */
export const AccountDeviceWell = ({ m }: { m: AccountDeviceModel }) => {
  const size = { desktop: m.desktop, narrow: m.narrow, tiny: m.tiny };
  const toast = useAccountToastRows(m.announce);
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
      {toast.vibration === null ? null : (
        <AccountSettingRow
          name="Vibration"
          small="A short buzz when something fails."
          items={ON_OFF}
          value={toast.vibration}
          onChange={toast.setVibration}
          size={size}
        />
      )}
      {toast.sounds === null ? null : (
        <AccountSettingRow
          name="Sounds"
          small="A soft tone with every notification."
          items={ON_OFF}
          value={toast.sounds}
          onChange={toast.setSounds}
          size={size}
        />
      )}
    </GdWellSection>
  );
};

import { GdWellSection } from '../../glass-deck/gd-well-section';
import { AccountSettingRow } from './account-setting-row.native';
import type { AccountDeviceModel } from './use-account-screen';

/**
 * Native: This device (Account 5.14): the theme preference and the "Solid bars" preference as Surfaces, kept on
 * the device, so they work while loading, on error and offline. Web: `account-device-well.tsx`.
 */
export const AccountDeviceWell = ({ m }: { m: AccountDeviceModel }) => {
  const size = { desktop: false, narrow: m.narrow, tiny: m.tiny };
  return (
    <GdWellSection icon="today" title="This device">
      <AccountSettingRow
        first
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

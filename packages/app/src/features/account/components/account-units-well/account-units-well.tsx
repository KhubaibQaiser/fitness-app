'use client';

import { Text } from 'tamagui';
import { GdRoll } from '@gymos/ui';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import type { AccountModel } from '../../use-account-screen';
import { AccountSettingRow } from '../account-setting-row/account-setting-row';

/**
 * Units (Account 5.13): weight, height and measurements save at once; the heading's status word rolls through
 * "Saving…" and "Saved" (hidden from assistive technology; the live region says "Saved."). A failed save puts
 * the thumb back and opens the row's error line. While loading, on error and offline the choices sit at .4.
 */
export const AccountUnitsWell = ({ m }: { m: AccountModel }) => {
  const size = { desktop: m.desktop, narrow: m.narrow, tiny: m.tiny };
  return (
    <GdWellSection
      icon="tools"
      title="Units"
      status={
        <Text className="sv" aria-hidden>
          <GdRoll value={m.saveWord} />
        </Text>
      }
    >
      <AccountSettingRow
        name="Weight"
        items={[
          { id: 'kg', label: 'kg' },
          { id: 'lb', label: 'lb' },
        ]}
        value={m.units?.weight ?? null}
        onChange={(v) => m.choose('weight', v)}
        off={m.unitsOff}
        canFail
        error={m.errors.weight}
        size={size}
      />
      <AccountSettingRow
        name="Height"
        items={[
          { id: 'cm', label: 'cm' },
          { id: 'ft_in', label: 'ft / in' },
        ]}
        value={m.units?.height ?? null}
        onChange={(v) => m.choose('height', v)}
        off={m.unitsOff}
        canFail
        error={m.errors.height}
        size={size}
      />
      <AccountSettingRow
        name="Measurements"
        small="Saved to your coach profile. Records stay metric."
        items={[
          { id: 'cm', label: 'cm' },
          { id: 'in', label: 'in' },
        ]}
        value={m.units?.length ?? null}
        onChange={(v) => m.choose('length', v)}
        off={m.unitsOff}
        canFail
        error={m.errors.length}
        size={size}
      />
    </GdWellSection>
  );
};

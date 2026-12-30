import { View } from 'react-native';
import { GdRoll } from '@gymos/ui';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import { useAccountLook } from '../../use-account-look.native';
import type { AccountModel } from '../../use-account-screen';
import { AccountSettingRow } from '../account-setting-row/account-setting-row.native';

/** The heading's 12/16 (`smallLabel`): the roll's box clips to this line. */
const STATUS_LINE = 16;

/**
 * Native: Units (Account 5.13): weight, height and measurements save at once; the heading's status word rolls
 * through "Saving…" and "Saved" (hidden from assistive technology; the live region says "Saved."). A failed
 * save puts the thumb back and opens the row's error line. While loading, on error and offline the choices sit
 * at .4. Web: `account-units-well.tsx`.
 */
export const AccountUnitsWell = ({ m }: { m: AccountModel }) => {
  const look = useAccountLook();
  const size = { desktop: false, narrow: m.narrow, tiny: m.tiny };
  return (
    <GdWellSection
      icon="tools"
      title="Units"
      status={
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ marginStart: 'auto' }}
        >
          <GdRoll value={m.saveWord} lineHeight={STATUS_LINE} style={look.status} />
        </View>
      }
    >
      <AccountSettingRow
        first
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

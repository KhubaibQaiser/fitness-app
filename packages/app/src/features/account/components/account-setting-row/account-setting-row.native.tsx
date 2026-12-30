import { Text, View } from 'react-native';
import { GdSegmented } from '../../../../glass-deck/gd-segmented/gd-segmented';
import type { GdSegmentedItem } from '../../../../glass-deck/gd-segmented/gd-segmented-types';
import { useAccountLook } from '../../use-account-look.native';
import { AccountErrorLine } from '../account-error-line/account-error-line.native';

/**
 * Native: a setting row and its choice (Account 5.12): the name and its small line, then the section control at
 * Account's phone sizes (13 px, `0 12px`; stacked and sharing the width under 375; 12 px under 360). A choice that
 * cannot run sits at .4 and takes no touch (the design's `inert`, 15). Web: `account-setting-row.tsx`.
 */
export const AccountSettingRow = (p: {
  name: string;
  small?: string;
  items: readonly GdSegmentedItem[];
  value: string | null;
  onChange: (id: string) => void;
  off?: boolean;
  /** A row that saves to the server keeps a place for its error line (the Units rows). */
  canFail?: boolean;
  error?: string | undefined;
  /** Native draws the phone layout at every width (O409), so `desktop` is read only by web. */
  size: { desktop: boolean; narrow: boolean; tiny: boolean };
  /** The first row under a heading has no rule line (web: `.wh + .pr`). */
  first?: boolean;
}) => {
  const s = useAccountLook();
  const off = p.off === true;
  return (
    <>
      <View style={s.row(p.first === true, p.size.narrow)}>
        <View style={{ flexShrink: 1, minWidth: 0 }}>
          <Text style={s.rowName}>{p.name}</Text>
          {p.small === undefined ? null : <Text style={s.small}>{p.small}</Text>}
        </View>
        <View
          style={{ flexShrink: 0, opacity: off ? 0.4 : 1 }}
          pointerEvents={off ? 'none' : 'auto'}
          accessibilityState={{ disabled: off }}
          accessibilityElementsHidden={off}
          importantForAccessibility={off ? 'no-hide-descendants' : 'auto'}
        >
          <GdSegmented
            variant="section"
            label={p.name}
            equal={p.size.narrow}
            buttonPadX={p.size.narrow ? 6 : 12}
            labelSize={p.size.tiny ? 12 : 13}
            items={p.items}
            value={p.value}
            onChange={p.onChange}
          />
        </View>
      </View>
      {p.canFail === true ? <AccountErrorLine text={p.error} /> : null}
    </>
  );
};

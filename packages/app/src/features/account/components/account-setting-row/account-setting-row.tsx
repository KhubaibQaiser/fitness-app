'use client';

import { Text, View } from 'tamagui';
import { GdSegmented } from '../../../../glass-deck/gd-segmented/gd-segmented';
import type { GdSegmentedItem } from '../../../../glass-deck/gd-segmented/gd-segmented-types';
import { AccountErrorLine } from '../account-error-line/account-error-line';

/**
 * A setting row and its choice (Account 5.12): the name (and a small line), then the section control at
 * Account's sizes: 13 px with `0 12px` on the phone, 14 px with `0 16px` from 1024, shared widths under 375
 * and 12 px under 360. A choice that cannot run sits at .4. An error line follows when a save failed.
 */
export const AccountSettingRow = ({
  name,
  small,
  items,
  value,
  onChange,
  off = false,
  canFail = false,
  error,
  size,
}: {
  name: string;
  small?: string;
  items: readonly GdSegmentedItem[];
  value: string | null;
  onChange: (id: string) => void;
  off?: boolean;
  /** A row that saves to the server keeps a place for its error line (the Units rows). */
  canFail?: boolean;
  error?: string | undefined;
  size: { desktop: boolean; narrow: boolean; tiny: boolean };
}) => (
  <>
    <View className="pr">
      <View className="tx">
        <Text render="b">{name}</Text>
        {small === undefined ? null : <Text render="small">{small}</Text>}
      </View>
      {/* `inert` takes the choices out of the tab order and the pointer's reach, so no pick can be queued offline. */}
      <View
        className={off ? 'ch off' : 'ch'}
        aria-disabled={off || undefined}
        {...(off ? ({ inert: true } as object) : {})}
      >
        <GdSegmented
          variant="section"
          label={name}
          equal={size.narrow}
          buttonPadX={size.narrow ? 6 : size.desktop ? 16 : 12}
          labelSize={size.tiny ? 12 : size.desktop ? 14 : 13}
          items={items}
          value={value}
          onChange={onChange}
        />
      </View>
    </View>
    {canFail ? <AccountErrorLine text={error} /> : null}
  </>
);

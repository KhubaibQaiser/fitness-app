'use client';

import { View } from 'tamagui';
import { GdWellSection } from '../../glass-deck/gd-well-section';

/**
 * The side column (design 5.6), part 2: "Kept out of this plan" with its "Edit" to the dietary profile. The
 * versions well waits on the version results (part 7); the two ADR-0024 wells are not built (O346 item 29).
 */
export const PlanDeckSide = ({
  rows,
  onEdit,
}: {
  rows: readonly { label: string; value: string }[];
  onEdit: () => void;
}) => (
  <GdWellSection
    icon="food"
    title="Kept out of this plan"
    action={
      <button type="button" className="lnk" aria-label="Edit the dietary profile" onClick={onEdit}>
        Edit
      </button>
    }
  >
    <dl className="kv">
      {rows.map((r) => (
        <View key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </View>
      ))}
    </dl>
  </GdWellSection>
);

'use client';

import { Text, View } from 'tamagui';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import type { PlanDeckVersionRow as Row } from '../../plan-deck-view';
import { PlanDeckVersionRow } from '../plan-deck-version-sheet/components/plan-deck-version-row';

/**
 * The side column (design 5.6, v5 17.5): "Kept out of this plan" with its "Edit" to the dietary profile, then
 * "Versions and how they went" once a version has been published, each row opening on its dates, then how it went
 * (5.11.1), and opening the version panel (5.11); the two ADR-0024 wells are not built (O346 item 29).
 */
export const PlanDeckSide = ({
  rows,
  versions,
  onEdit,
  onVersion,
}: {
  rows: readonly { label: string; value: string }[];
  versions: readonly Row[] | null;
  onEdit: () => void;
  onVersion: (key: string) => void;
}) => (
  <>
    <GdWellSection
      icon="food"
      title="Kept out of this plan"
      action={
        <button
          type="button"
          className="wact"
          aria-label="Edit the dietary profile"
          onClick={onEdit}
        >
          Edit
        </button>
      }
    >
      <dl className="kv">
        {rows.map((r) => (
          <View key={r.label}>
            <Text render="dt">{r.label}</Text>
            <Text render="dd">{r.value}</Text>
          </View>
        ))}
      </dl>
    </GdWellSection>
    {versions === null ? null : (
      <GdWellSection icon="trend" title="Versions and how they went" className="flat vw">
        <ul className="vs">
          {versions.map((r) => (
            <PlanDeckVersionRow key={r.key} r={r} onOpen={onVersion} />
          ))}
        </ul>
      </GdWellSection>
    )}
  </>
);

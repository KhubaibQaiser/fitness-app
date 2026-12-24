'use client';

import { Text, View } from 'tamagui';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import type { PlanDeckVersionRow } from './plan-deck-view';

const CHIP_CLASS = { live: 'chip', flag: 'chip flg', draft: 'chip off' } as const;

/**
 * The side column (design 5.6, v5 17.5): "Kept out of this plan" with its "Edit" to the dietary profile, then
 * "Versions and how they went" once a version has been published, each row opening on its dates. The rows' results
 * and the version panel they open wait on part 7, so the rows are plain text until then; the two ADR-0024 wells
 * are not built (O346 item 29).
 */
export const PlanDeckSide = ({
  rows,
  versions,
  onEdit,
}: {
  rows: readonly { label: string; value: string }[];
  versions: readonly PlanDeckVersionRow[] | null;
  onEdit: () => void;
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
            <li key={r.key} className={r.draft ? 'vr dis' : 'vr'}>
              <b>
                {r.name}
                {r.chip === null ? null : (
                  <i className={CHIP_CLASS[r.chip.tone]}>
                    <i />
                    {r.chip.label}
                  </i>
                )}
              </b>
              <span>{r.line}</span>
            </li>
          ))}
        </ul>
      </GdWellSection>
    )}
  </>
);

'use client';

import { useRef } from 'react';
import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdSheet } from '../../glass-deck/gd-sheet';
import type { PlanDeckSheet } from './plan-deck-view';

/**
 * The option sheet (design 5.8), read only in this part: one row per food with its energy and its amount as text,
 * the allergen line, the option's total against its meal's share, and "Done" (focus starts there). The stepper,
 * Swap, Remove and the links come with editing (part 3).
 */
export const PlanDeckOptionSheet = ({
  sheet: s,
  open,
  onClose,
}: {
  /** The last option opened: it stays while the sheet leaves. */
  sheet: PlanDeckSheet | null;
  open: boolean;
  onClose: () => void;
}) => {
  const done = useRef<HTMLButtonElement | null>(null);
  if (s === null) return null;
  return (
    <GdSheet
      open={open}
      onClose={onClose}
      title={s.title}
      hint={s.hint ?? undefined}
      initialFocus={done}
    >
      <View className="gd-pls">
        <View className="sh-b">
          <ul className="it">
            {s.rows.map((r) => (
              <li key={r.id}>
                <b>{r.name}</b>
                <em>{r.kcal}</em>
                <span className="am">{r.amount}</span>
                {r.allergen === null ? null : <span className="al">{r.allergen}</span>}
              </li>
            ))}
          </ul>
          <View className="tot">
            <span className={s.total.tone === 'off' ? 'ov' : undefined}>
              {s.total.tone === 'none' ? null : (
                <GdIcon
                  name={s.total.tone === 'in' ? 'check' : 'alert'}
                  use="mark"
                  color="currentColor"
                />
              )}
              {s.total.text}
            </span>
            <b>{s.total.kcal} kcal</b>
          </View>
        </View>
        <View className="row2">
          <button ref={done} type="button" className="act quiet" onClick={onClose}>
            Done
          </button>
        </View>
      </View>
    </GdSheet>
  );
};

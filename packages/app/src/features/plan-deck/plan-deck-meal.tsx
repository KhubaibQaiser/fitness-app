'use client';

import { View } from 'tamagui';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { PlanDeckNotSaved } from './plan-deck-not-saved';
import { PlanDeckOptionRow } from './plan-deck-option-row';
import { PlanDeckOptionTabs } from './plan-deck-option-tabs';
import type { PlanDeckMeal as Meal } from './plan-deck-view';

/**
 * A meal (design 5.4, v5 17.6): its name alone (O417), then one well holding, with two or three options, the compact
 * range control (shared 9.18, O417: 18 px sides, 4 between the letter and its alert, 44 × 44 to touch) and the
 * chosen option. A meal with one option has no control. Adding an option is part 5's.
 */
export const PlanDeckMeal = ({
  m,
  chosen,
  slide,
  bump = null,
  failed = null,
  onChoose,
  onOpen,
}: {
  m: Meal;
  /** The chosen option's key: A until the coach switches (O416, open point 45). */
  chosen: string;
  slide: 'r' | 'l' | null;
  bump?: { optionKey: string; n: number } | null;
  failed?: string | null;
  onChoose: (key: string) => void;
  onOpen: (key: string) => void;
}) => {
  const o = m.options.find((x) => x.key === chosen) ?? m.options[0];
  if (o === undefined) throw new Error(`PlanDeckMeal: meal ${m.key} has no option`);
  return (
    <section className="meal" aria-label={m.name}>
      <View className="m-h in">
        <b>{m.name}</b>
      </View>
      <View className="well flat">
        {m.options.length < 2 ? null : (
          <View className="sw5">
            <PlanDeckOptionTabs chosen={o.key}>
              <GdSegmented
                variant="range"
                label={`${m.name} options`}
                buttonPadX={18}
                gap={4}
                buttonMinWidth={44}
                value={o.key}
                onChange={onChoose}
                items={m.options.map((x) => ({
                  id: x.key,
                  label: x.letter,
                  name: x.seg.name,
                  ...(x.seg.alert === null ? {} : { alert: x.seg.alert }),
                }))}
              />
            </PlanDeckOptionTabs>
          </View>
        )}
        {/* Keyed on the option, so a switch restarts the slide (17.11: a second switch restarts it). */}
        <PlanDeckOptionRow
          key={o.key}
          o={o}
          slide={slide}
          bump={bump?.optionKey === o.key ? bump.n : 0}
          onOpen={onOpen}
        />
        {failed === null ? null : <PlanDeckNotSaved line={failed} onRetry={null} />}
      </View>
    </section>
  );
};

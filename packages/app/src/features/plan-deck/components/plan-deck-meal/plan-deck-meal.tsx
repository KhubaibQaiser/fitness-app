'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdSegmented } from '../../../../glass-deck/gd-segmented/gd-segmented';
import { NOT_CHECKED } from '../../plan-deck-save-words';
import type { PlanDeckMeal as Meal } from '../../plan-deck-view';
import type { PlanDeckMealWork } from '../../use-plan-deck-options';
import { PlanDeckAdded } from '../plan-deck-added';
import { PlanDeckBuildFailed } from '../plan-deck-build-failed';
import { PlanDeckBuilding } from '../plan-deck-building/plan-deck-building';
import { PlanDeckMealHead } from '../plan-deck-meal-head';
import { PlanDeckNotSaved } from '../plan-deck-not-saved';
import { PlanDeckOptionRow } from '../plan-deck-option-sheet/components/plan-deck-option-row';
import { PlanDeckOptionTabs } from '../plan-deck-option-sheet/components/plan-deck-option-tabs';
import { PlanDeckSnackEmpty } from '../plan-deck-snack-empty';

const BUILDING = 'building';

/**
 * A meal (design 5.4, v5 17.6): its name alone (O417), then one well holding, with two or three options, the compact
 * range control (shared 9.18, O417: 18 px sides, 4 between the letter and its alert, 44 × 44 to touch) and the
 * chosen option. On a draft with fewer than three, "Add option" (17.7) follows, and the well also shows the planner building one, its
 * failure, or the line with Undo.
 */
export const PlanDeckMeal = ({
  m,
  chosen,
  slide,
  bump = null,
  work,
  failed = null,
  isChecking = false,
  isHeld = false,
  isWaiting = false,
  onRemove = null,
  onCheckAgain = null,
  onChoose,
  onOpen,
  onAdd,
  onAgain,
  onSelf,
  onUndo,
}: {
  m: Meal;
  /** The chosen option's key: A until the coach switches (O416, open point 45). */
  chosen: string;
  slide: 'r' | 'l' | null;
  bump?: { optionKey: string; n: number } | null;
  work: PlanDeckMealWork;
  failed?: string | null;
  isChecking?: boolean;
  isHeld?: boolean;
  isWaiting?: boolean;
  onRemove?: (() => void) | null;
  onCheckAgain?: (() => void) | null;
  onChoose: (key: string) => void;
  onOpen: (key: string) => void;
  onAdd: () => void;
  onAgain: () => void;
  onSelf: () => void;
  onUndo: () => void;
}) => {
  const o = m.options.find((x) => x.key === chosen) ?? m.options[0];
  if (o === undefined && m.isSnack)
    return (
      <section className="meal" aria-label={m.name} data-meal={m.key} inert={isHeld}>
        <PlanDeckMealHead name={m.name} isWaiting={isWaiting} onRemove={onRemove} />
        <View className="well flat">
          <PlanDeckSnackEmpty about={m.aimKcal} onAdd={m.add === null ? null : onSelf} />
        </View>
      </section>
    );
  const segments = [
    ...m.options.map((x) => ({
      id: x.key,
      label: x.letter,
      name: x.seg.name,
      ...(x.seg.alert === null ? {} : { alert: x.seg.alert }),
      ...(work.building === null ? {} : { waits: true }),
    })),
    ...(work.building === null
      ? []
      : [
          {
            id: BUILDING,
            label: work.building.letter,
            name: `Option ${work.building.letter}, being built`,
            mark: <i className="dot5" />,
            waits: true,
          },
        ]),
  ];
  const isEmpty = o === undefined && m.add === null && work.building === null;
  const shown = work.building === null ? (o?.key ?? '') : BUILDING;
  return (
    <section className="meal" aria-label={m.name} data-meal={m.key} inert={isHeld}>
      <PlanDeckMealHead name={m.name} isWaiting={isWaiting} onRemove={onRemove} />
      <View className="well flat">
        {segments.length < 2 && work.add === null ? null : (
          <View className="sw5">
            {segments.length < 2 ? null : (
              <PlanDeckOptionTabs chosen={shown}>
                <GdSegmented
                  variant="range"
                  label={`${m.name} options`}
                  buttonPadX={18}
                  gap={4}
                  buttonMinWidth={44}
                  value={shown}
                  onChange={onChoose}
                  items={segments}
                />
              </PlanDeckOptionTabs>
            )}
            {work.add === null ? null : (
              <button
                type="button"
                className="lnk add5"
                data-add={m.key}
                aria-label={`Add option ${work.add} to ${m.name}`}
                aria-haspopup="dialog"
                aria-disabled={work.held || undefined}
                onClick={onAdd}
              >
                <GdIcon name="plus" use="wellHeading" color="currentColor" />
                {`Add option ${work.add}`}
              </button>
            )}
          </View>
        )}
        {work.failed === null ? null : (
          <PlanDeckBuildFailed
            letter={work.failed.letter}
            line={work.failed.line}
            unsure={work.failed.lost}
            onAgain={onAgain}
            onSelf={onSelf}
          />
        )}
        {work.undo === null ? null : (
          <PlanDeckAdded
            letter={work.undo.letter}
            busy={work.undo.busy}
            error={work.undo.error}
            unsure={work.undo.lost}
            onUndo={onUndo}
          />
        )}
        {/* Keyed on the option, so a switch restarts the slide (17.11: a second switch restarts it). */}
        {work.building !== null ? (
          <PlanDeckBuilding letter={work.building.letter} about={m.aimKcal} />
        ) : o === undefined ? null : (
          <PlanDeckOptionRow
            key={o.key}
            o={o}
            slide={slide}
            bump={bump?.optionKey === o.key ? bump.n : 0}
            isOut={isChecking && o.isOpen === true}
            onOpen={onOpen}
          />
        )}
        {isEmpty ? <p className="note6">No foods yet.</p> : null}
        {o?.isOpen !== true || onCheckAgain === null ? null : (
          <PlanDeckNotSaved line={NOT_CHECKED} onRetry={onCheckAgain} isWide />
        )}
        {failed === null ? null : <PlanDeckNotSaved line={failed} onRetry={null} />}
      </View>
    </section>
  );
};

'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdSheet } from '../../glass-deck/gd-sheet';
import { PlanDeckAddingRow } from './plan-deck-adding-row';
import { PlanDeckCount } from './plan-deck-count';
import { PlanDeckFoodRow } from './plan-deck-food-row';
import { PlanDeckFoodSearch } from './plan-deck-food-search';
import { PlanDeckLive } from './plan-deck-live';
import type { PlanDeckSheet } from './plan-deck-view';
import type { PlanDeckEditModel } from './use-plan-deck-edit';
import { usePlanDeckOptionSheet } from './use-plan-deck-option-sheet';

export const PlanDeckOptionSheet = ({
  sheet: s,
  open,
  edit,
  say,
  onSay,
  onClose,
}: {
  sheet: PlanDeckSheet | null;
  open: boolean;
  edit: PlanDeckEditModel;
  say: { text: string; n: number };
  onSay: (text: string) => void;
  onClose: () => void;
}) => {
  const { body, done } = usePlanDeckOptionSheet(open, edit);
  if (s === null) return null;
  const picking = s.edit === null ? null : edit.pick;
  return (
    <GdSheet
      open={open}
      onClose={picking === null ? onClose : edit.leavePick}
      title={s.title}
      hint={s.hint ?? undefined}
      initialFocus={done}
      pinnedFoot
    >
      <View ref={body} className="gd-pls">
        <PlanDeckLive say={say} />
        {picking !== null && s.edit !== null ? (
          <PlanDeckFoodSearch
            label={picking.kind === 'add' ? 'Add a food' : `Swap ${picking.row.name}`}
            blocked={s.edit.blocked}
            onPick={edit.choose}
            onSay={onSay}
          />
        ) : (
          <View className="sh-b">
            <ul className="it">
              {s.rows.map((r) => (
                <PlanDeckFoodRow
                  key={r.id}
                  row={r}
                  edit={s.edit === null ? null : edit}
                  only={s.rows.length < 2}
                />
              ))}
              {edit.adding === null ? null : <PlanDeckAddingRow a={edit.adding} />}
            </ul>
            <View className="tot" aria-busy={edit.checking || undefined}>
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
              <b>
                <PlanDeckCount value={s.total.kcal} />
              </b>
            </View>
            {s.edit === null ? null : (
              <View className="sh-links">
                <button
                  type="button"
                  className="lnk"
                  data-focus="add"
                  aria-disabled={edit.reshaping || undefined}
                  onClick={edit.startAdd}
                >
                  <GdIcon name="plus" use="wellHeading" color="currentColor" />
                  Add a food
                </button>
              </View>
            )}
          </View>
        )}
        {edit.notice === '' ? null : (
          <p className="fe" role="alert">
            {edit.notice}
          </p>
        )}
        <View className="row2">
          {picking === null ? (
            <button
              ref={done}
              type="button"
              data-focus="done"
              className={s.edit === null ? 'act quiet' : 'act a-go'}
              onClick={onClose}
            >
              Done
            </button>
          ) : (
            <button type="button" className="act quiet" onClick={edit.leavePick}>
              Back
            </button>
          )}
        </View>
      </View>
    </GdSheet>
  );
};

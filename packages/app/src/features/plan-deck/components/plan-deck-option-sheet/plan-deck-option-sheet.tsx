'use client';

import { View } from 'tamagui';
import { GdSheet } from '../../../../glass-deck/gd-sheet/gd-sheet';
import type { PlanDeckSheet } from '../../plan-deck-view';
import type { PlanDeckEditModel } from '../../use-plan-deck-edit';
import { usePlanDeckOptionSheet } from '../../use-plan-deck-option-sheet';
import { PlanDeckFit } from '../plan-deck-fit/plan-deck-fit';
import { PlanDeckFoodSearch } from '../plan-deck-food-search';
import { PlanDeckLive } from '../plan-deck-live';
import { PlanDeckOptionFoods } from './components/plan-deck-option-foods';
import { PlanDeckOptionLinks } from './components/plan-deck-option-links';

export const PlanDeckOptionSheet = ({
  sheet: s,
  fresh,
  open,
  food,
  edit,
  say,
  onSay,
  onRemove,
  onClose,
}: {
  sheet: PlanDeckSheet | null;
  fresh: boolean;
  open: boolean;
  food: string | null;
  edit: PlanDeckEditModel;
  say: { text: string; n: number };
  onSay: (text: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) => {
  const { body, done, field, swap } = usePlanDeckOptionSheet(open, edit, food);
  if (s === null) return null;
  const picking = s.edit === null ? null : edit.pick;
  const started = s.rows.length > 0;
  return (
    <GdSheet
      open={open}
      onClose={picking === null ? onClose : edit.leavePick}
      title={s.title}
      titleMark={
        fresh ? (
          <i className="chip off">
            <i />
            New
          </i>
        ) : undefined
      }
      hint={s.hint ?? undefined}
      initialFocus={fresh ? field : food === null ? done : swap}
      pinnedFoot
    >
      <View ref={body} className="gd-pls">
        <PlanDeckLive say={say} />
        {picking !== null && s.edit !== null ? (
          <PlanDeckFoodSearch
            key="pick"
            label={picking.kind === 'add' ? 'Add a food' : `Swap ${picking.row.name}`}
            clientId={edit.clientId}
            blocked={s.edit.blocked}
            onPick={edit.choose}
            onSay={onSay}
          />
        ) : fresh && s.edit !== null ? (
          <PlanDeckFoodSearch
            key="build"
            label="Add a food"
            clientId={edit.clientId}
            blocked={s.edit.blocked}
            fieldRef={field}
            isHeld={edit.waits}
            onFull={edit.isFull ? edit.explain : null}
            onPick={edit.choose}
            onSay={onSay}
          >
            {started ? (
              <>
                <p className="sh-h">{`In option ${s.edit.letter}`}</p>
                <PlanDeckOptionFoods sheet={s} edit={edit} />
                {s.total.fitTo === undefined || s.rows.length === 0 ? null : (
                  <PlanDeckFit kcal={s.total.fitTo} edit={edit} />
                )}
              </>
            ) : (
              <p className="empty5">
                {`No foods yet. Option ${s.edit.letter} is added when you press Save; the client sees nothing until you publish.`}
              </p>
            )}
          </PlanDeckFoodSearch>
        ) : (
          <View className="sh-b">
            <PlanDeckOptionFoods sheet={s} edit={edit} />
            {s.edit === null ? null : <PlanDeckOptionLinks edit={edit} />}
          </View>
        )}
        {edit.notice === '' ? null : (
          <p className="fe" role="alert">
            {edit.notice}
          </p>
        )}
        <View className="row2">
          {picking !== null ? (
            <button type="button" className="act quiet" onClick={edit.leavePick}>
              Back
            </button>
          ) : (
            <>
              {s.edit === null || s.edit.only || s.rows.length === 0 ? null : (
                <button
                  type="button"
                  className="act danger"
                  aria-disabled={edit.waits || !edit.canRemoveOption || undefined}
                  onClick={onRemove}
                >
                  Remove option
                </button>
              )}
              <button
                ref={done}
                type="button"
                data-focus="done"
                className={s.edit === null || !started ? 'act quiet' : 'act a-go'}
                onClick={onClose}
              >
                {started ? 'Done' : 'Cancel'}
              </button>
            </>
          )}
        </View>
      </View>
    </GdSheet>
  );
};

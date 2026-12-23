'use client';

import { useRef } from 'react';
import type { Food } from '@gymos/contracts';
import { GdButton } from '../../glass-deck/gd-button';
import { GdField } from '../../glass-deck/gd-field';
import type { GdInputInstance } from '../../glass-deck/gd-field-types';
import { GdSheet } from '../../glass-deck/gd-sheet';
import { IntakeIcon } from './intake-icon';
import { useIntakeFoodSheet } from './use-intake-food-sheet';

/**
 * The food search sheet (design 5.22, O444): the shipped food search (`GET /v1/foods`, as `PlanFoodPicker`), each
 * row a toggle that adds or removes the food at once; the sheet stays open until Done, Escape or the scrim.
 */
export const IntakeFoodSheet = ({
  open,
  chosen,
  onToggle,
  onClose,
  wide = false,
  searchFirst = false,
}: {
  open: boolean;
  chosen: ReadonlySet<string>;
  onToggle: (food: Food) => void;
  onClose: () => void;
  wide?: boolean;
  searchFirst?: boolean;
}) => {
  const s = useIntakeFoodSheet();
  const search = useRef<GdInputInstance>(null);
  return (
    <GdSheet
      open={open}
      onClose={onClose}
      wide={wide}
      {...(searchFirst ? { initialFocus: search } : {})}
      title="Add a preferred food"
      hint="The planner picks these more often."
    >
      <span className={wide ? 'gd-isheet foot' : 'gd-isheet'}>
        <GdField
          id="intake-food-q"
          label="Search foods"
          value={s.q}
          onChangeText={s.setQ}
          inputRef={search}
        />
        <span className="fres" role="group" aria-label="Foods" aria-busy={s.fetching}>
          {s.failed ? (
            <span className="jnote" role="alert">
              The foods did not load.{' '}
              <button type="button" className="tb" onClick={s.retry}>
                Try again
              </button>
            </span>
          ) : s.waiting ? (
            <span className="jnote">Loading foods…</span>
          ) : s.items.length === 0 ? (
            <span className="jnote">No food matches &quot;{s.term}&quot;.</span>
          ) : (
            s.items.map((food) => {
              const on = chosen.has(food.id);
              return (
                <button
                  key={food.id}
                  type="button"
                  className="mi"
                  data-press=""
                  aria-pressed={on}
                  onClick={() => onToggle(food)}
                >
                  <span className="fn">{food.name}</span>
                  {on ? <IntakeIcon name="check" size={16} stroke={2.4} /> : null}
                  <span className="fa">{on ? 'Added' : 'Add'}</span>
                </button>
              );
            })
          )}
        </span>
        <GdButton
          kind="primary"
          label="Done"
          bare={wide}
          box={{ height: 52, radius: 16 }}
          onPress={onClose}
        />
      </span>
    </GdSheet>
  );
};

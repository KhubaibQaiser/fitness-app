'use client';

import type { ReactNode, RefObject } from 'react';
import { View } from 'tamagui';
import type { Food } from '@gymos/contracts';
import { usePlanDeckFoodSearch } from '../use-plan-deck-food-search';

export const PlanDeckFoodSearch = ({
  label,
  clientId,
  blocked,
  onPick,
  onSay,
  fieldRef,
  isHeld = false,
  onFull = null,
  children,
}: {
  label: string;
  clientId: string;
  blocked: Readonly<Record<string, string>>;
  onPick: (food: Food) => void;
  onSay: (text: string) => void;
  fieldRef?: RefObject<HTMLInputElement | null>;
  isHeld?: boolean;
  onFull?: (() => void) | null;
  children?: ReactNode;
}) => {
  const s = usePlanDeckFoodSearch(clientId, blocked, fieldRef);
  return (
    <>
      <View className={onFull === null ? 'q5' : 'q5 wait'}>
        <label className="fl" htmlFor={s.id}>
          {label}
        </label>
        <input
          ref={s.field}
          id={s.id}
          className="fld"
          type="search"
          placeholder="Search foods, such as rice"
          autoComplete="off"
          autoFocus
          readOnly={onFull !== null}
          aria-disabled={onFull !== null || undefined}
          onClick={onFull ?? undefined}
          value={s.value}
          onChange={(e) => s.set(e.target.value)}
        />
      </View>
      <View className="sh-b">
        {s.hits.length === 0 ? null : (
          <ul className="res5" aria-label="Foods">
            {s.hits.map((h) => (
              <li key={h.food.id}>
                <button
                  type="button"
                  aria-disabled={h.blocked !== null || isHeld || onFull !== null || undefined}
                  onClick={() => {
                    if (onFull !== null) onFull();
                    else if (h.blocked !== null) onSay(`${h.name}. ${h.blocked}.`);
                    else if (!isHeld) {
                      s.clear();
                      onPick(h.food);
                    }
                  }}
                >
                  <b>{h.name}</b>
                  <span>{h.energy}</span>
                  {h.blocked === null ? null : <small>{h.blocked}</small>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {s.status === null ? null : (
          <p className="empty5" role={s.status === 'failed' ? 'alert' : 'status'}>
            {s.status === 'searching'
              ? 'Searching…'
              : s.status === 'none'
                ? `No food in the catalog matches “${s.query}”.`
                : "Couldn't load the foods. "}
            {s.status === 'failed' ? (
              <button type="button" className="lnk" onClick={s.retry}>
                Try again
              </button>
            ) : null}
          </p>
        )}
        {children}
      </View>
    </>
  );
};

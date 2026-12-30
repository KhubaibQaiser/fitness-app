'use client';

import type { RefObject } from 'react';
import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import type { SaveBar } from '../plan-deck-save-words';
import { usePlanDeckSaveBar } from '../use-plan-deck-save-bar';

export const PlanDeckSaveBar = ({
  bar,
  returnFocus,
  onAct,
  onDiscard,
}: {
  bar: SaveBar | null;
  returnFocus: RefObject<HTMLElement | null>;
  onAct: (act: NonNullable<SaveBar['main']>['act']) => void;
  onDiscard: () => void;
}) => {
  const s = usePlanDeckSaveBar(bar, returnFocus);
  if (!s.isMounted || s.bar === null) return null;
  const { kind, mark, line, small, canDiscard, main } = s.bar;
  const isSaving = kind === 'saving';
  return (
    <View
      ref={s.box}
      role="region"
      aria-label="Unsaved changes"
      className={s.isLeaving ? 'bar6 out' : 'bar6'}
    >
      <GlassDeckSurface depth="near" radius={26} className={kind === 'saved' ? 'b6 ok' : 'b6'}>
        <p className={mark === 'alert' ? 'b6t bad' : 'b6t'}>
          {mark === null ? null : mark === 'dot' ? (
            <i className="dot5" />
          ) : (
            <span className={mark === 'told' ? 'b6m ov' : 'b6m'}>
              <GdIcon name={mark === 'check' ? 'check' : 'alert'} use="kind" color="currentColor" />
            </span>
          )}
          <span>
            {line}
            {small === null ? null : <small>{small}</small>}
          </span>
        </p>
        {canDiscard || main !== null ? (
          <View className="b6a">
            {canDiscard ? (
              <button
                type="button"
                className="act quiet"
                aria-disabled={isSaving || undefined}
                onClick={() => {
                  if (!isSaving) onDiscard();
                }}
              >
                Discard changes
              </button>
            ) : null}
            {main === null ? null : (
              <button
                type="button"
                className={main.act === 'close' ? 'act quiet' : 'act a-go'}
                aria-busy={isSaving || undefined}
                aria-disabled={isSaving || undefined}
                onClick={() => {
                  if (!isSaving) onAct(main.act);
                }}
              >
                {main.label}
              </button>
            )}
          </View>
        ) : null}
      </GlassDeckSurface>
      <span className="sr" role="status">
        {s.told}
      </span>
    </View>
  );
};

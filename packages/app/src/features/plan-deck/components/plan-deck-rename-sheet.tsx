'use client';

import { useId, useRef } from 'react';
import { View } from 'tamagui';
import { GdFailureLine } from '../../../glass-deck/gd-failure-line/gd-failure-line';
import { GdSheet } from '../../../glass-deck/gd-sheet/gd-sheet';
import type { PlanDeckDraftModel } from '../use-plan-deck-draft';

export const PlanDeckRenameSheet = ({ r }: { r: PlanDeckDraftModel['rename'] }) => {
  const field = useRef<HTMLInputElement | null>(null);
  const id = useId();
  return (
    <GdSheet
      open={r.open}
      onClose={r.close}
      title="Plan name"
      hint="Shown to you in the version list and to the client on the PDF."
      initialFocus={field}
    >
      <form
        className="gd-pls ren"
        onSubmit={(e) => {
          e.preventDefault();
          r.save();
        }}
      >
        <View className="sh-b">
          <label className="fl" htmlFor={id}>
            Name
          </label>
          <input
            ref={field}
            id={id}
            className="fld"
            maxLength={50}
            placeholder={`Version ${r.version}`}
            autoComplete="off"
            readOnly={r.saving || r.moved}
            aria-describedby={`${id}-h ${id}-e`}
            value={r.value}
            onChange={(e) => r.set(e.target.value)}
          />
          <p id={`${id}-h`} className="fh">
            {`Up to 50 characters. Leave it empty to use "Version ${r.version}".`}
          </p>
          {r.failure === null ? (
            <p id={`${id}-e`} className="fe" role="alert">
              {r.error}
            </p>
          ) : (
            <GdFailureLine
              key={r.failure.attempt}
              id={`${id}-e`}
              failure={r.failure}
              place="sheet"
            />
          )}
        </View>
        <View className="row2">
          {r.moved ? null : (
            <button
              type="button"
              className="act quiet"
              aria-disabled={r.saving || undefined}
              onClick={r.close}
            >
              Cancel
            </button>
          )}
          <button type="submit" className={r.moved ? 'act quiet' : 'act a-go'} aria-busy={r.saving}>
            {r.moved
              ? 'Close'
              : r.saving
                ? 'Saving…'
                : r.failure === null
                  ? 'Save name'
                  : 'Try again'}
          </button>
        </View>
      </form>
    </GdSheet>
  );
};

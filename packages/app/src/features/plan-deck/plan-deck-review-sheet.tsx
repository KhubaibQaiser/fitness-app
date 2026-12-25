'use client';

import { useId, useRef } from 'react';
import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdFailureLine } from '../../glass-deck/gd-failure-line/gd-failure-line';
import { GdSheet } from '../../glass-deck/gd-sheet';
import { PlanDeckCheckRow } from './plan-deck-check-row';
import { PlanDeckLive } from './plan-deck-live';
import { PlanDeckNotSaved } from './plan-deck-not-saved';
import { READ_FAILURE_LINE } from './plan-deck-view';
import type { PlanDeckPublishModel } from './use-plan-deck-publish';

export const PlanDeckReviewSheet = ({
  p,
  say,
}: {
  p: PlanDeckPublishModel;
  say: { text: string; n: number };
}) => {
  const first = useRef<HTMLInputElement | null>(null);
  const failureId = useId();
  if (p.review === null) return null;
  const { blocked, rows, outside, publish, hint } = p.review;
  return (
    <GdSheet
      open={p.open}
      onClose={p.close}
      title="Review and publish"
      hint={hint}
      initialFocus={blocked === null ? first : p.keep}
    >
      <View className="gd-pls">
        <PlanDeckLive say={say} />
        <View className="sh-b">
          {blocked === null ? (
            <>
              <dl className="kv">
                {rows.map((r) => (
                  <View key={r.label}>
                    <dt>{r.label}</dt>
                    <dd>{r.value}</dd>
                  </View>
                ))}
              </dl>
              {outside === null ? null : (
                <PlanDeckCheckRow
                  label={outside}
                  checked={p.ticks.outside}
                  onChange={p.tickOutside}
                  inputRef={first}
                />
              )}
              <PlanDeckCheckRow
                label="I reviewed this plan"
                checked={p.ticks.reviewed}
                onChange={p.tickReviewed}
                inputRef={outside === null ? first : undefined}
              />
              {p.unsaved === 0 ? null : (
                <p className="fh">
                  {p.unsaved === 1
                    ? "1 change isn't saved, so it won't be published."
                    : `${p.unsaved} changes aren't saved, so they won't be published.`}
                </p>
              )}
              {p.unsure === 0 ? null : (
                <p className="fh">
                  {p.unsure === 1
                    ? '1 change may not be saved. Check it before you publish.'
                    : `${p.unsure} changes may not be saved. Check them before you publish.`}
                </p>
              )}
              {p.stale ? (
                <PlanDeckNotSaved line={READ_FAILURE_LINE.again} onRetry={p.reread} />
              ) : p.failure === null ? null : (
                <GdFailureLine
                  key={p.failure.attempt}
                  id={failureId}
                  failure={p.failure}
                  place="sheet"
                />
              )}
            </>
          ) : (
            <View className="pl-w al">
              <GdIcon name="alert" use="kind" color="currentColor" />
              <span>{blocked}</span>
            </View>
          )}
        </View>
        <View className="row2">
          <button
            ref={p.keep}
            type="button"
            data-focus="keep"
            className="act quiet"
            aria-disabled={p.busy || undefined}
            onClick={p.close}
          >
            Keep editing
          </button>
          {blocked === null ? (
            <button
              type="button"
              className="act a-go"
              aria-busy={p.busy || p.waiting}
              aria-disabled={!p.ready || p.waiting || undefined}
              onClick={p.act}
            >
              {p.busy
                ? 'Publishing…'
                : p.waiting
                  ? 'Checking…'
                  : p.stale || p.failure === null || p.failure.isUnsure
                    ? publish
                    : 'Try again'}
            </button>
          ) : null}
        </View>
      </View>
    </GdSheet>
  );
};

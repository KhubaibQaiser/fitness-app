'use client';

import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import { GdSheet } from '../../../glass-deck/gd-sheet/gd-sheet';
import { IntakeDraftRow } from './intake-draft-row';
import { INTAKE_DRAFTS_STYLE_HREF, intakeDraftsCss } from './intake-drafts-css';
import type { IntakeDraftsSheetModel } from './use-intake-drafts-sheet';

export const IntakeDraftsSheet = ({ m }: { m: IntakeDraftsSheetModel }) => (
  <>
    <style href={INTAKE_DRAFTS_STYLE_HREF} precedence="default">
      {intakeDraftsCss()}
    </style>
    <GdSheet
      open={m.isOpen}
      onClose={m.close}
      title="New client"
      hint="Continue an unfinished intake, or start a new one."
      initialFocus={m.firstRef}
    >
      <span ref={m.bodyRef} tabIndex={-1} className={m.reduced ? 'gd-drafts rm' : 'gd-drafts'}>
        {m.shown === 'loading' ? (
          <span className="note" role="status">
            Loading drafts…
          </span>
        ) : null}
        {m.shown === 'failed' ? (
          <span className="note" role="alert">
            The drafts did not load.{' '}
            <button type="button" className="again" onClick={m.retry}>
              Try again
            </button>
          </span>
        ) : null}
        {m.items.map((draft, i) => (
          <IntakeDraftRow
            key={draft.id}
            draft={draft}
            isOpening={m.openingId === draft.id}
            buttonRef={i === 0 ? m.firstRef : undefined}
            onPress={() => m.resume(draft.id)}
          />
        ))}
        <span className="go">
          <GdButton
            kind="primary"
            bare
            label="Start a new intake"
            box={{ height: 52, radius: 16 }}
            onPress={m.startNew}
          />
        </span>
      </span>
    </GdSheet>
  </>
);

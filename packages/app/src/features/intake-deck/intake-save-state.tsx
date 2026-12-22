'use client';

import { IntakeIcon } from './intake-icon';
import type { IntakeSaveState as SaveState } from './use-intake-save';

/** Where the draft's save stands, in the head (design 5.2). Its `status` region stays while it is empty. */
export const IntakeSaveState = ({ state, onRetry }: { state: SaveState; onRetry: () => void }) => (
  <p className={state === 'failed' ? 'savec bad' : 'savec'} role="status">
    {state === 'saving' ? (
      <>
        <i className="dot" aria-hidden />
        <span>
          Saving<span className="sr"> the draft</span>…
        </span>
      </>
    ) : null}
    {state === 'saved' ? (
      <>
        <IntakeIcon name="check" size={16} stroke={2.2} />
        <span>
          <span className="sr">Draft </span>Saved
        </span>
      </>
    ) : null}
    {state === 'failed' ? (
      <>
        <IntakeIcon name="warn" size={16} stroke={2.2} />
        <span>
          <span className="sr">Draft </span>Not saved
        </span>
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      </>
    ) : null}
  </p>
);

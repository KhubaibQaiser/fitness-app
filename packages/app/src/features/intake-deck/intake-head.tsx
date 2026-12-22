'use client';

import { GdIconButton } from '../../glass-deck/gd-icon-button';
import { IntakeIcon } from './intake-icon';
import { IntakeSaveState } from './intake-save-state';
import type { IntakeModel } from './use-intake-screen';

/**
 * The head (design 5.1): on the phone Close, the title, the save state; from 1024 the title, the save state pushed
 * right, Close last (drawn last, first in the tab order, section 8).
 */
export const IntakeHead = ({ m, titleId }: { m: IntakeModel; titleId: string }) => (
  <header className="head">
    <span className="hb">
      <GdIconButton name="Close new client" seat={44} onPress={m.close}>
        <IntakeIcon name="x" />
      </GdIconButton>
    </span>
    <h1 id={titleId} className="h1">
      New client
    </h1>
    <IntakeSaveState state={m.saveState} onRetry={m.retrySave} />
  </header>
);

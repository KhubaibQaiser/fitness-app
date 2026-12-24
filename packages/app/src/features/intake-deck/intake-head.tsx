'use client';

import { GdIconButton } from '../../glass-deck/gd-icon-button';
import { IntakeIcon } from './intake-icon';
import { IntakeSaveState } from './intake-save-state';
import type { IntakeModel } from './use-intake-screen';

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

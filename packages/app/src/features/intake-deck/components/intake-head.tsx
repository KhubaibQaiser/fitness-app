'use client';

import { GdIcon } from '@gymos/ui';
import { GdIconButton } from '../../../glass-deck/gd-icon-button';
import type { IntakeModel } from '../use-intake-screen';
import { IntakeSaveState } from './intake-save-state/intake-save-state';

export const IntakeHead = ({ m, titleId }: { m: IntakeModel; titleId: string }) => (
  <header className="head">
    <span className="hb">
      <GdIconButton name="Back to Clients" seat={44} onPress={m.close}>
        <GdIcon name="leftArrow" color="currentColor" />
      </GdIconButton>
    </span>
    <h1 id={titleId} className="h1">
      New client
    </h1>
    <IntakeSaveState state={m.saveState} onRetry={m.retrySave} />
  </header>
);

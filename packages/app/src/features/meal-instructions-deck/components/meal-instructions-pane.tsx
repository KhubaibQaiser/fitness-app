'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import {
  GD_WELL_STYLE_HREF,
  gdWellWebCss,
} from '../../../glass-deck/gd-well-section/gd-well-web-css';
import type { MealInstructionsModel } from '../use-meal-instructions-screen';
import { MealInstructionsAfter } from './meal-instructions-after';
import { MealInstructionsField } from './meal-instructions-field';
import { MealInstructionsLoading } from './meal-instructions-loading';
import { MealInstructionsMessage } from './meal-instructions-message';
import { MealInstructionsSlot } from './meal-instructions-slot';

export const MealInstructionsPane = ({ m }: { m: MealInstructionsModel }) => (
  <View className="pane" aria-busy={m.mode === 'loading' || undefined}>
    <style href={GD_WELL_STYLE_HREF} precedence="default">
      {gdWellWebCss()}
    </style>
    <GlassDeckSurface depth="mid" radius={28} className="pane-in">
      {m.mode === 'loading' ? <MealInstructionsLoading /> : null}
      {m.mode === 'ok' ? (
        <>
          <MealInstructionsSlot shows={String(m.newer)} reduced={m.reduced}>
            {m.newer ? (
              <MealInstructionsMessage
                kind="banner"
                role="status"
                title="A newer saved version exists"
              >
                Saving will replace it.
              </MealInstructionsMessage>
            ) : null}
          </MealInstructionsSlot>
          <MealInstructionsField m={m} />
          <MealInstructionsAfter m={m} />
        </>
      ) : null}
    </GlassDeckSurface>
  </View>
);

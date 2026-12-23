'use client';

import { useId } from 'react';
import { View } from 'tamagui';
import { GdConfirmDialog } from '../../glass-deck/gd-confirm-dialog/gd-confirm-dialog';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll';
import { MealInstructionsBar } from './meal-instructions-bar';
import { MealInstructionsChip } from './meal-instructions-chip';
import { MealInstructionsHead } from './meal-instructions-head';
import { MealInstructionsPane } from './meal-instructions-pane';
import { MealInstructionsSky } from './meal-instructions-sky';
import { useMealInstructionsScreen } from './use-meal-instructions-screen';

export const MealInstructionsScreen = () => {
  const m = useMealInstructionsScreen();
  const titleId = useId();
  return (
    <MealInstructionsSky reduced={m.reduced}>
      {m.mounted ? (
        <View className="app">
          <View render="main" aria-labelledby={titleId} className="col">
            <GdScreenScroll wide foot="dock">
              <MealInstructionsHead titleId={titleId} onBack={m.leave.leave} />
              <View className="whor">
                <p className="who">{m.who}</p>
                <MealInstructionsChip chip={m.chip} />
              </View>
              <View key={m.mode} className={m.mode === 'ok' ? 'deck rise' : 'deck'}>
                <MealInstructionsPane m={m} />
                {m.mode === 'ok' ? <MealInstructionsBar m={m} /> : null}
              </View>
            </GdScreenScroll>
          </View>
        </View>
      ) : null}
      <GdConfirmDialog
        open={m.leave.asking}
        title="Discard changes?"
        line="Your changes to the instructions will not be saved."
        keepLabel="Keep editing"
        dropLabel="Discard"
        onKeep={m.leave.keep}
        onDrop={m.leave.discard}
      />
      <View aria-live="polite" className="sr">
        {m.say}
      </View>
    </MealInstructionsSky>
  );
};

'use client';

import { useId } from 'react';
import { View } from 'tamagui';
import { GdConfirmDialog } from '../../glass-deck/gd-confirm-dialog/gd-confirm-dialog';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note/gd-empty-note';
import { GdScreenScroll } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll';
import { MealInstructionsBar } from './components/meal-instructions-bar';
import { MealInstructionsChip } from './components/meal-instructions-chip';
import { MealInstructionsHead } from './components/meal-instructions-head';
import { MealInstructionsPane } from './components/meal-instructions-pane';
import { MealInstructionsSky } from './components/meal-instructions-sky';
import { useMealInstructionsScreen, type MealVisit } from './use-meal-instructions-screen';

export const MealInstructionsPage = (visit: MealVisit) => {
  const m = useMealInstructionsScreen(visit);
  const titleId = useId();
  const failed = m.mode === 'error';
  return (
    <MealInstructionsSky reduced={m.reduced}>
      <View className="app">
        <View render="section" aria-labelledby={titleId} className={failed ? 'col fail' : 'col'}>
          <GdScreenScroll wide foot={failed ? 'none' : 'dock-bar'}>
            <MealInstructionsHead titleId={titleId} title={m.title} onBack={m.leave.leave} />
            <View className="whor">
              <p className="who">{m.who}</p>
              <MealInstructionsChip chip={m.chip} />
            </View>
            {failed ? null : (
              <View key={m.mode} className={m.mode === 'ok' ? 'deck rise' : 'deck'}>
                <MealInstructionsPane m={m} />
                {m.mode === 'ok' ? <MealInstructionsBar m={m} /> : null}
              </View>
            )}
          </GdScreenScroll>
        </View>
        {failed ? (
          <View role="alert" style={m.noteBox}>
            <GdEmptyNote
              icon="alert"
              title="Could not load your instructions"
              line="Check your connection, then try again."
              action={{ label: 'Try again', onPress: m.retry }}
            />
          </View>
        ) : null}
      </View>
      <GdConfirmDialog
        open={m.leave.asking}
        title={m.leave.words.title}
        line={m.leave.words.line}
        keepLabel={m.leave.words.keep}
        dropLabel={m.leave.words.drop}
        onKeep={m.leave.keep}
        onDrop={m.leave.discard}
      />
      <p aria-live="polite" className="sr">
        {m.say}
      </p>
    </MealInstructionsSky>
  );
};

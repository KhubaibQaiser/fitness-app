'use client';

import { View } from 'tamagui';
import { savedWords } from './meal-instructions-copy';
import { MealInstructionsMessage } from './meal-instructions-message';
import { MealInstructionsSlot } from './meal-instructions-slot';
import { useMealInstructionsReveal } from './use-meal-instructions-reveal';
import type { MealInstructionsModel } from './use-meal-instructions-screen';

export const MealInstructionsAfter = ({ m }: { m: MealInstructionsModel }) => {
  const { failure, saved, reduced } = m;
  const ref = useMealInstructionsReveal(failure !== null, reduced);
  const shows =
    failure !== null
      ? failure.sentence
      : saved === null
        ? ''
        : `${String(saved.numbers)} ${String(saved.changed)}`;
  return (
    <View ref={ref} className={shows === '' ? 'after none' : 'after'}>
      <MealInstructionsSlot shows={shows} reduced={reduced}>
        {failure === null ? null : (
          <MealInstructionsMessage
            kind="alert"
            role="alert"
            title="The instructions weren’t saved."
          >
            {failure.sentence}
          </MealInstructionsMessage>
        )}
        {saved?.numbers === true ? (
          <MealInstructionsMessage
            kind="banner"
            role="status"
            title="Your instructions mention numbers"
          >
            GymOS never lets the AI state calories or macros, so that line may be ignored, or meals
            may get plain names.
          </MealInstructionsMessage>
        ) : null}
        {saved === null ? null : (
          <MealInstructionsMessage kind="note" role="status">
            {savedWords(saved.changed)}
          </MealInstructionsMessage>
        )}
      </MealInstructionsSlot>
    </View>
  );
};

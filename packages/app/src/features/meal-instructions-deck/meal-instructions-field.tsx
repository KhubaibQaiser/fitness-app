'use client';

import { lazy, Suspense } from 'react';
import type { TextShortcut } from 'react-native-enriched-html';
import { View } from 'tamagui';
import { HELPER, isOtherFormatKey, PLACEHOLDER } from './meal-instructions-copy';
import { MealInstructionsTools } from './meal-instructions-tools';
import type { MealInstructionsModel } from './use-meal-instructions-screen';

const EnrichedTextInput = lazy(() =>
  import('react-native-enriched-html').then((m) => ({ default: m.EnrichedTextInput })),
);

const NO_AUTOLINK = null;
const SHORTCUTS: TextShortcut[] = [{ trigger: '- ', style: 'unordered_list' }];
const PLACEHOLDER_COLOR = 'color-mix(in srgb,var(--gd-ink2) 60%,transparent)';

export const MealInstructionsField = ({ m }: { m: MealInstructionsModel }) => {
  const { field } = m;
  const { id } = field;
  return (
    <section className="gd-well" aria-labelledby={`${id}-l`} inert={m.saving}>
      <View className="lbl">
        <span id={`${id}-l`}>Your instructions</span>
      </View>
      <View className={field.invalid ? 'rt bad' : 'rt'}>
        <MealInstructionsTools field={field} />
        <View
          ref={field.area}
          id={`${id}-a`}
          className="ta"
          onKeyDownCapture={(e) => {
            if (!isOtherFormatKey(e.nativeEvent)) return;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <Suspense fallback={null}>
            <EnrichedTextInput
              ref={field.editor}
              defaultValue={m.shown?.html ?? ''}
              placeholder={PLACEHOLDER}
              placeholderTextColor={PLACEHOLDER_COLOR}
              scrollEnabled={false}
              linkRegex={NO_AUTOLINK}
              textShortcuts={SHORTCUTS}
              onChangeHtml={field.onChangeHtml}
              onChangeText={field.onChangeText}
              onChangeState={field.onChangeState}
            />
          </Suspense>
        </View>
      </View>
      <p id={`${id}-e`} className="fe" role="alert">
        {m.limit}
      </p>
      <p id={`${id}-c`} className={m.full ? 'cnt over' : 'cnt'}>
        {m.counter}
      </p>
      <p id={`${id}-h`} className="hlp">
        {HELPER}
      </p>
    </section>
  );
};

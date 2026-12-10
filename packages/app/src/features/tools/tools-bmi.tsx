'use client';

import { useState } from 'react';
import { parseWeight } from '@gymos/core/units';
import {
  AlertBanner,
  Card,
  FormField,
  HeightField,
  Stat,
  useFocusChain,
  XStack,
  YStack,
} from '@gymos/ui';
import { useMe, usePublicConfig } from '../../api';
import { bmiCategory, bmiOf, type BmiCategory } from '../../lib/bmi';
import { parsePositive, resolveHeightCmInput } from '../../lib/height-units';
import { unitPrefsFrom } from '../../lib/unit-prefs';

const TONE = {
  Underweight: 'warning',
  Normal: 'success',
  Overweight: 'warning',
  Obese: 'danger',
} as const satisfies Record<BmiCategory, 'danger' | 'success' | 'warning'>;

const categorize = (bmi: number) => {
  const label = bmiCategory(bmi);
  return { label, tone: TONE[label] };
};

/** WHO BMI calculator, unit-aware — reads weight/height in the user's unit prefs. */
export const ToolsBmi = () => {
  const me = useMe();
  const config = usePublicConfig();
  const prefs = unitPrefsFrom(me.data, config.data);

  const [weight, setWeight] = useState(() => (prefs.weight === 'kg' ? '75' : '165'));
  const [heightCmInput, setHeightCmInput] = useState('175');
  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('9');

  const w = parsePositive(weight);
  const weightKg = w !== null ? parseWeight(w, prefs.weight) : null;

  const heightCm = resolveHeightCmInput(prefs.height, {
    cm: heightCmInput,
    ft: heightFt,
    inches: heightIn,
  });

  const bmi = bmiOf(weightKg, heightCm);
  const category = bmi !== null ? categorize(bmi) : null;

  const names =
    prefs.height === 'cm'
      ? (['weight', 'heightCm'] as const)
      : (['weight', 'heightFt', 'heightIn'] as const);
  const chain = useFocusChain(names);

  return (
    <YStack gap="4">
      {chain.toolbar}
      <XStack gap="3" flexWrap="wrap">
        <YStack flex={1} minWidth={140}>
          <FormField
            label="Weight"
            value={weight}
            onChangeText={setWeight}
            inputMode="decimal"
            unit={prefs.weight}
            {...chain.bind('weight')}
          />
        </YStack>
        <YStack flex={1} minWidth={prefs.height === 'cm' ? 140 : 200}>
          <HeightField
            unit={prefs.height}
            valueCm={heightCmInput}
            valueFt={heightFt}
            valueIn={heightIn}
            onChangeCm={setHeightCmInput}
            onChangeFt={setHeightFt}
            onChangeIn={setHeightIn}
            cmField={chain.bind('heightCm')}
            ftField={chain.bind('heightFt')}
            inField={chain.bind('heightIn')}
          />
        </YStack>
      </XStack>

      <Card>
        <Stat
          label="BMI"
          value={bmi !== null ? bmi.toFixed(1) : '-'}
          {...(category
            ? { hint: category.label, tone: category.tone }
            : { hint: 'Enter weight and height' })}
        />
      </Card>

      {category ? (
        <AlertBanner tone={category.tone} title={category.label}>
          WHO adult categories: underweight {'<'} 18.5 · normal 18.5–24.9 · overweight 25–29.9 ·
          obese ≥ 30.
        </AlertBanner>
      ) : null}
    </YStack>
  );
};

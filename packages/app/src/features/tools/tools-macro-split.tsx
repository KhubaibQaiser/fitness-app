'use client';

import { useState } from 'react';
import { KCAL_PER_G } from '@gymos/core/nutrition';
import { Body, Card, FormField, Muted, Stat, useFocusChain, XStack, YStack } from '@gymos/ui';
import { MACRO_PRESETS, macroSplit } from '../../lib/macro-split';

const DEFAULT_PRESET = MACRO_PRESETS[0];

const parsePositive = (raw: string): number | null => {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Macro split presets with optional kcal → grams. */
export const ToolsMacroSplit = () => {
  const [presetId, setPresetId] = useState<string>(DEFAULT_PRESET.id);
  const [kcal, setKcal] = useState('2200');

  const preset = MACRO_PRESETS.find((p) => p.id === presetId) ?? DEFAULT_PRESET;
  const calories = parsePositive(kcal);
  const split = calories !== null ? macroSplit(calories, preset) : null;
  const proteinG = split?.protein.grams ?? null;
  const fatG = split?.fat.grams ?? null;
  const carbG = split?.carbs.grams ?? null;

  const chain = useFocusChain(['kcal']);

  return (
    <YStack gap="4">
      {chain.toolbar}
      <YStack gap="2">
        {MACRO_PRESETS.map((p) => {
          const selected = p.id === preset.id;
          return (
            <Card
              key={p.id}
              interactive
              tone={selected ? 'accent' : 'default'}
              // A hovered preset also takes bg.hover, so the selected one adds the selection border (N10).
              borderColor={selected ? 'actionBorder' : 'borderSubtle'}
              onPress={() => setPresetId(p.id)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <XStack alignItems="center" justifyContent="space-between" gap="3">
                <Body fontFamily="heading" fontWeight="700">
                  {p.label}
                </Body>
                <Muted fontFamily="mono" fontSize={13}>
                  P {p.proteinPct}% · F {p.fatPct}% · C {p.carbPct}%
                </Muted>
              </XStack>
            </Card>
          );
        })}
      </YStack>

      <FormField
        label="Daily calories"
        value={kcal}
        onChangeText={setKcal}
        inputMode="numeric"
        unit="kcal"
        hint={`Grams use ${KCAL_PER_G.protein} / ${KCAL_PER_G.fat} / ${KCAL_PER_G.carbs} kcal per gram for P / F / C`}
        {...chain.bind('kcal')}
      />

      <Card>
        <XStack gap="4" flexWrap="wrap">
          <Stat
            label="Protein"
            value={proteinG !== null ? String(proteinG) : '-'}
            hint={`${preset.proteinPct}% · g`}
          />
          <Stat
            label="Fat"
            value={fatG !== null ? String(fatG) : '-'}
            hint={`${preset.fatPct}% · g`}
          />
          <Stat
            label="Carbs"
            value={carbG !== null ? String(carbG) : '-'}
            hint={`${preset.carbPct}% · g`}
          />
        </XStack>
      </Card>
    </YStack>
  );
};

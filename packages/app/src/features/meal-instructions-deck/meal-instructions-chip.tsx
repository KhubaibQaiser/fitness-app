'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import type { MealChip } from './use-meal-instructions-screen';

const WORDS = {
  dirty: 'Unsaved changes',
  saving: 'Saving…',
  saved: 'Saved',
  failed: 'Not saved',
} as const;

export const MealInstructionsChip = ({ chip }: { chip: MealChip }) => (
  <View role="status" className={chip === 'failed' ? 'savec bad' : 'savec'}>
    {chip === 'saving' ? <i className="dot" aria-hidden /> : null}
    {chip === 'saved' ? <GdIcon name="check" use="kind" color="currentColor" /> : null}
    {chip === 'failed' ? <GdIcon name="warn" use="kind" color="currentColor" /> : null}
    {chip === null ? null : <span>{WORDS[chip]}</span>}
  </View>
);

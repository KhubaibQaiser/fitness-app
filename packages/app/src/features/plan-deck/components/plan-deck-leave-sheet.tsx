'use client';

import { useRef } from 'react';
import { View } from 'tamagui';
import { GdSheet } from '../../../glass-deck/gd-sheet/gd-sheet';
import type { PlanDeckLeaveModel } from '../use-plan-deck-leave';

export const PlanDeckLeaveSheet = ({ m }: { m: PlanDeckLeaveModel }) => {
  const keep = useRef<HTMLButtonElement | null>(null);
  return (
    <GdSheet
      open={m.open}
      onClose={m.keep}
      title={m.words.title}
      hint={m.words.line}
      initialFocus={keep}
    >
      <View className="gd-pls">
        <View className="row2 lv6">
          <button ref={keep} type="button" className="act quiet" onClick={m.keep}>
            Keep editing
          </button>
          <button type="button" className="act quiet" onClick={m.act}>
            {m.words.act}
          </button>
        </View>
      </View>
    </GdSheet>
  );
};

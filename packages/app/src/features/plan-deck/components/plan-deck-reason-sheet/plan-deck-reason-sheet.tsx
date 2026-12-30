'use client';

import { View } from 'tamagui';
import { GdSheet } from '../../../../glass-deck/gd-sheet/gd-sheet';
import type { PlanDeckReasonSheetModel } from '../../use-plan-deck-reason-sheet';
import { PlanDeckReasonField } from '../plan-deck-reason-field';

export const PlanDeckReasonSheet = <T,>({ r }: { r: PlanDeckReasonSheetModel<T> }) => (
  <GdSheet
    open={r.open}
    onClose={r.close}
    title="This client needs your override"
    hint={r.line}
    initialFocus={r.fieldRef}
  >
    <View className="gd-pls">
      <View className="sh-b">
        <PlanDeckReasonField
          value={r.value}
          error={r.error}
          fieldRef={r.fieldRef}
          onChange={r.set}
        />
      </View>
      <View className="row2">
        <button type="button" className="act quiet" onClick={r.close}>
          Cancel
        </button>
        <button type="button" className="act a-go" onClick={r.act}>
          {r.actLabel}
        </button>
      </View>
    </View>
  </GdSheet>
);

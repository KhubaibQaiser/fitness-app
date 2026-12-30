'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';
import type { ActivityLevel, GoalPreset, GoalRate, Sex } from '@gymos/core/nutrition';
import { useReducedMotion } from '@gymos/ui';
import { useMe, usePublicConfig } from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import { weeklyDeltaKgFromPublicConfig } from '../../lib/goal-pace';
import type { MacroPresetId } from '../../lib/macro-split';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { useReadsFailed } from '../../lib/use-reads-failed';
import { useUnitsChange } from '../../lib/use-units-change';
import {
  toolsBadFields,
  toolsGroupError,
  toolsInUnits,
  toolsMarksIn,
  toolsValues,
  type ToolsFieldId,
  type ToolsTyped,
} from './tools-fields';
import { toolsBmiView, toolsMacroView, toolsSay, toolsTdeeView } from './tools-results';

export type ToolsCalc = 'tdee' | 'bmi' | 'macros';

/** The live region waits this long after the last change before it speaks (Tools 9.2). */
const SAY_AFTER_MS = 700;

const subscribeOnline = (cb: () => void) => onlineManager.subscribe(cb);
const online = () => onlineManager.isOnline();
const onlineOnServer = () => true;

/**
 * The Tools screen's whole model (docs/revamp/design/tools/design.md): the load, the calculator in front, the
 * inputs and which of them are marked, what each calculator shows, the working, the offline pill and the words
 * the live region says. Every number is worked out in `tools-results.ts` from `packages/core`.
 */
export const useToolsScreen = () => {
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const reduced = useReducedMotion();
  const me = useMe();
  const config = usePublicConfig();
  const loading = me.isPending || config.isPending;
  // No silent fall-back to kg, cm and the engine's paces (state 3): the calculators wait for both.
  const failed = useReadsFailed(me, config) && !loading;
  const units = unitPrefsFrom(me.data, config.data);

  // The server knows neither the window nor the theme: the screen draws after hydration on a hard load, and on the first commit of a client navigation.
  const mounted = useInBrowser();
  const [calc, setCalc] = useState<ToolsCalc>('tdee');
  const [typed, setTyped] = useState<ToolsTyped>({});
  const values = toolsValues(typed, units);
  const [sex, setSex] = useState<Sex>('M');
  const [activity, setActivity] = useState<ActivityLevel>(1.55);
  const [preset, setPresetState] = useState<GoalPreset>('LOSE');
  const [rate, setRate] = useState<GoalRate>('STANDARD');
  const [targetKcal, setTargetKcal] = useState<number | null>(null);
  const [macro, setMacro] = useState<MacroPresetId>('balanced');
  const [marked, setMarked] = useState<readonly ToolsFieldId[]>([]);
  const [open, setOpen] = useState(false);

  useUnitsChange(loading || failed ? null : units, (from, to) => {
    const now = toolsInUnits(typed, from, to);
    setTyped(now);
    setMarked((m) => toolsBadFields(toolsValues(now, to), to, toolsMarksIn(m, from, to)));
  });

  const setValue = (id: ToolsFieldId, next: string) => {
    setTyped((t) => ({ ...t, [id]: next }));
    // Marked fields are checked again on each keystroke (shared 9.37); feet and inches check each other.
    const nextValues = { ...values, [id]: next };
    setMarked((m) => toolsBadFields(nextValues, units, m));
  };
  // A field is checked when it is left.
  const check = (id: ToolsFieldId) => {
    const bad = toolsBadFields(values, units, [id]).length > 0;
    setMarked((m) => (bad ? (m.includes(id) ? m : [...m, id]) : m.filter((x) => x !== id)));
  };

  const heightIds: ToolsFieldId[] = units.height === 'cm' ? ['heightCm'] : ['heightFt', 'heightIn'];
  const groupIds: Record<ToolsCalc, ToolsFieldId[]> = {
    tdee: ['weight', 'age', ...heightIds],
    bmi: ['weight', ...heightIds],
    macros: ['kcal'],
  };
  const bad = marked.filter((id) => groupIds[calc].includes(id));

  const tdee = toolsTdeeView({
    ...values,
    sex,
    activity,
    preset,
    rate,
    targetKcal,
    units,
    weeklyDeltaForRate: (r) => weeklyDeltaKgFromPublicConfig(config.data, preset, r),
  });
  const bmi = toolsBmiView(values, units);
  const macros = toolsMacroView(macro, values.kcal);

  const said =
    calc === 'tdee'
      ? toolsSay({ calc, tdee })
      : calc === 'bmi'
        ? toolsSay({ calc, bmi })
        : toolsSay({ calc, macros });
  const [say, setSay] = useState('');
  const isOnline = useSyncExternalStore(subscribeOnline, online, onlineOnServer);
  const [wasOnline, setWasOnline] = useState(isOnline);
  if (wasOnline !== isOnline) {
    setWasOnline(isOnline);
    setSay(isOnline ? 'Back online.' : 'Offline. The calculators still work.');
  }
  useEffect(
    function announceSettledCalculatorResult() {
      if (loading || failed) return undefined;
      const timer = setTimeout(() => setSay(said), SAY_AFTER_MS);
      return () => clearTimeout(timer);
    },
    [said, loading, failed],
  );

  return {
    mounted,
    desktop,
    // Under 375 the Sex row stacks and its buttons share the width (3.5).
    narrow: width < 375,
    reduced,
    loading,
    failed,
    retry: () => {
      void me.refetch();
      void config.refetch();
    },
    units,
    calc,
    setCalc,
    values,
    setValue,
    check,
    bad,
    groupError: toolsGroupError(bad, units),
    sex,
    setSex,
    activity,
    setActivity,
    preset,
    // Choosing a goal resets the pace to Standard and clears a custom target, as shipped.
    setPreset: (next: GoalPreset) => {
      setPresetState(next);
      setRate('STANDARD');
      setTargetKcal(null);
    },
    setRate: (next: GoalRate) => {
      setRate(next);
      setTargetKcal(null);
    },
    setTarget: (kcal: number, nearest: GoalRate) => {
      setTargetKcal(kcal);
      setRate(nearest);
    },
    macro,
    setMacro,
    tdee,
    bmi,
    macros,
    open,
    toggleOpen: () => setOpen((o) => !o),
    offline: !isOnline,
    say,
  };
};

export type ToolsModel = ReturnType<typeof useToolsScreen>;

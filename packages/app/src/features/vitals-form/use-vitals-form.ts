'use client';

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { calendarDateYearsAgo, todayCalendarDate, type GdGoPhase } from '@gymos/ui';
import { useClientDetail, useMe, usePublicConfig, useRecordVitalsHeld, useVitals } from '../../api';
import {
  bodyFatEstimateWords,
  latestWaistOf,
} from '../../components/body-fat-estimate/body-fat-estimate';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { useReadsFailed } from '../../lib/use-reads-failed';
import type { TaskFormAlertWords } from '../task-form/components/task-form-alert';
import { leaveSent, leaveUnsent } from '../task-form/task-form-leaving';
import { StoppedError } from '../task-form/task-form-send';
import { useTaskForm } from '../task-form/use-task-form';
import { useTaskFormSave } from '../task-form/use-task-form-save';
import { useVitalsValues } from './use-vitals-values';
import { measuredOnLine, olderNote, vitalsWhen, type VitalsPress } from './vitals-form-date';
import {
  lastReadings,
  typedCount,
  typedWaistCm,
  vitalsLeaveLine,
  vitalsPayload,
  vitalsSentLine,
  vitalsWeightLine,
  type VitalsFieldId,
} from './vitals-form-fields';
import {
  newVitalsEntry,
  stillUnsaved,
  VITALS_WORDS,
  vitalsChangeOf,
  vitalsHeld,
  vitalsKept,
} from './vitals-save';

const READY_FOCUS_MS = 60;
const YEARS_BACK = 5;
const EMPTY: TaskFormAlertWords = {
  title: 'Enter at least one measurement',
  sentence: 'Fill in only what was measured.',
  retry: false,
};

export const useVitalsForm = ({ clientId, direct }: { clientId: string; direct: boolean }) => {
  const me = useMe();
  const config = usePublicConfig();
  const detail = useClientDetail(clientId);
  const vitals = useVitals(clientId);
  const [openedOn] = useState(() => todayCalendarDate());
  const [day, setDay] = useState(openedOn);
  const [say, setSay] = useState('');
  const [alert, setAlert] = useState('');
  const [phase, setPhase] = useState<GdGoPhase>('idle');
  const [entry, setEntry] = useState(newVitalsEntry);
  const [isOpened, setIsOpened] = useState(false);
  const { weight, length } = unitPrefsFrom(me.data, config.data);
  const units = { weight, length };
  const primary = useRef<HTMLElement>(null);
  const pressedBefore = useRef<VitalsPress | null>(null);
  const [restoredPress, setRestoredPress] = useState<VitalsPress | null>(null);
  useLayoutEffect(
    function syncPressedVitals() {
      if (restoredPress !== null) pressedBefore.current = restoredPress;
    },
    [restoredPress],
  );

  const failed = useReadsFailed(me, config, detail, vitals);
  const ready = !failed && [me, config, detail, vitals].every((read) => read.data !== undefined);
  const name = detail.data?.client.name ?? '';
  const first = name.split(' ')[0] ?? name;
  const items = vitals.data?.items ?? [];
  const last = lastReadings(items);

  const fields = useVitalsValues(units);
  const count = typedCount(fields.values);
  const changed = count > 0 || day !== openedOn;
  const form = useTaskForm({
    clientId,
    direct,
    dirty: changed && phase !== 'success',
    saving: phase === 'waiting',
    onDiscard: () => save.drop(isSent),
  });
  const place = `/clients/${clientId}/vitals/new`;
  const at = me.data === undefined ? null : { coachId: me.data.userId, place };
  const held = useRecordVitalsHeld(clientId, vitalsHeld, {
    place: { name: 'vitals', href: place },
    words: {
      failed: VITALS_WORDS.notSaved,
      unsure: VITALS_WORDS.maybeSaved,
      saved: `Vitals saved for ${first}`,
    },
    isRepeatSafe: false,
    changeOf: vitalsChangeOf,
  });
  const save = useTaskFormSave({
    clientId,
    at,
    store: vitalsKept,
    refresh: held.refresh,
    form,
    setPhase,
    onTold: () => {
      const next = at === null ? undefined : vitalsKept.oldest(at, units);
      if (next !== undefined) held.sayAgain({ clientId, kept: next }, stillUnsaved(next));
    },
  });
  const isSent = phase === 'waiting' || form.unsure;
  if (ready && !isOpened) {
    setIsOpened(true);
    const kept = at === null ? undefined : vitalsKept.oldest(at, units);
    if (kept !== undefined) {
      setEntry(kept.typed.entry);
      setDay(kept.typed.day);
      setRestoredPress(kept.typed.pressed);
      fields.restore(kept.typed.values);
      save.restore(kept);
    }
  }

  const scheduleReadyFocus = useEffectEvent(() => {
    if (!form.desktop) return undefined;
    const timer = setTimeout(
      () => document.getElementById('vitals-weight')?.focus({ preventScroll: true }),
      READY_FOCUS_MS,
    );
    return () => clearTimeout(timer);
  });
  useEffect(
    function focusWeightWhenReady() {
      if (!ready) return undefined;
      return scheduleReadyFocus();
    },
    [ready],
  );

  const submit = async () => {
    if (phase !== 'idle') return;
    if (count === 0) {
      save.setFailure(EMPTY);
      setAlert(`${EMPTY.title}. ${EMPTY.sentence}`);
      fields.goTo('weight', 0);
      return;
    }
    const problems = fields.check();
    setAlert(problems.alert);
    if (problems.first !== null) return;
    setSay('Saving');
    const { pressed, when } = vitalsWhen(
      day,
      { day: todayCalendarDate(), at: new Date().toISOString() },
      pressedBefore.current,
    );
    pressedBefore.current = pressed;
    const now = {
      body: vitalsPayload(fields.values, units, when),
      known: new Set(items.map((row) => row.id)),
    };
    const saved = await save.send({
      typed: { entry, values: fields.values, day, pressed, units },
      request: (sent) => held.save({ ...sent, now }),
      said: () => `Vitals saved for ${first}`,
      onStopped: (error) => {
        if (error instanceof StoppedError) held.refresh();
      },
    });
    setSay(saved ? 'Saved' : '');
    if (!saved)
      setTimeout(() => primary.current?.querySelector<HTMLElement>('[role=button]')?.focus(), 0);
  };

  return {
    form,
    fields,
    save,
    phase,
    units,
    name,
    first,
    last,
    say,
    alert,
    primary,
    state: ready ? ('ready' as const) : failed ? ('failed' as const) : ('loading' as const),
    retry: () => {
      for (const query of [me, config, detail, vitals]) if (query.isError) void query.refetch();
    },
    submit: () => void submit(),
    leaving: isSent
      ? leaveSent(vitalsSentLine(fields.values, first))
      : leaveUnsent(vitalsLeaveLine(fields.values, first)),
    date: {
      value: day,
      min: calendarDateYearsAgo(YEARS_BACK),
      max: openedOn,
      helper: measuredOnLine(day),
      note: olderNote(day, last.weight?.day, first, openedOn),
      onChange: (next: string) => {
        setDay(next);
        save.setFailure(null);
      },
    },
    edit: (id: VitalsFieldId) => (text: string) => {
      fields.edit(id, text);
      save.setFailure(null);
    },
    enterFrom: (id: VitalsFieldId) => () => {
      const next = fields.next(id);
      if (next === undefined) void submit();
      else fields.goTo(next, 0);
    },
    weightLine: vitalsWeightLine(
      fields.values.weight,
      last.weight,
      last.weight !== undefined && day < last.weight.day,
      units,
    ),
    bodyFat:
      detail.data === undefined
        ? null
        : bodyFatEstimateWords(
            detail.data.client,
            typedWaistCm(fields.values, units),
            latestWaistOf(items),
            openedOn,
          ),
  };
};

export type VitalsForm = ReturnType<typeof useVitalsForm>;

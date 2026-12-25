'use client';

import { useEffect, useRef, useState } from 'react';
import { calendarDateYearsAgo, todayCalendarDate, type GdGoPhase } from '@gymos/ui';
import { useClientDetail, useMe, usePublicConfig, useRecordVitalsHeld, useVitals } from '../../api';
import {
  bodyFatEstimateWords,
  latestWaistOf,
} from '../../components/body-fat-estimate/body-fat-estimate';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { useReadsFailed } from '../../lib/use-reads-failed';
import type { TaskFormAlertWords } from '../task-form/task-form-alert';
import { leaveSent, leaveUnsent } from '../task-form/task-form-leaving';
import { useTaskForm } from '../task-form/use-task-form';
import { useTaskFormSave } from '../task-form/use-task-form-save';
import { useVitalsValues } from './use-vitals-values';
import { measuredOnLine, olderNote } from './vitals-form-date';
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
import { vitalsOnFile } from './vitals-on-file';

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
  const { weight, length } = unitPrefsFrom(me.data, config.data);
  const units = { weight, length };
  const primary = useRef<HTMLElement>(null);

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
  });
  const { record, onFile, refresh } = useRecordVitalsHeld(clientId);
  const save = useTaskFormSave({
    operation: 'vitals.record',
    clientId,
    request: record,
    checkFor: (body) => {
      const known = new Set(items.map((row) => row.id));
      return async () => vitalsOnFile(await onFile(), known, body);
    },
    refresh,
    words: {
      notSaved: "The vitals weren't saved.",
      maybeSaved: 'The vitals may not be saved.',
      serverRefused: "The server didn't save them.",
      saved: `Vitals saved for ${first}`,
    },
    form,
    setPhase,
  });

  useEffect(() => {
    if (!ready || !form.desktop) return undefined;
    const timer = setTimeout(
      () => document.getElementById('vitals-weight')?.focus({ preventScroll: true }),
      READY_FOCUS_MS,
    );
    return () => clearTimeout(timer);
  }, [ready]);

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
    const saved = await save.send(vitalsPayload(fields.values, units, day, todayCalendarDate()));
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
    leaving:
      phase === 'waiting' || form.unsure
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

'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { targetWeightFloors } from '@gymos/core/nutrition';
import { todayCalendarDate, type GdGoPhase } from '@gymos/ui';
import {
  useClientDetail,
  useMe,
  usePublicConfig,
  useSaveActiveGoalHeld,
  useVitals,
} from '../../api';
import { ageYearsFromDob } from '../../lib/goal-preview';
import { lowTargetProblem } from '../../lib/low-target-weight';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { isSameUnits } from '../../lib/vital-reading';
import { useBirthDate } from '../client-birth-date/use-birth-date';
import { leaveSent, leaveUnsent } from '../task-form/task-form-leaving';
import { useTaskForm } from '../task-form/use-task-form';
import { useTaskFormSave } from '../task-form/use-task-form-save';
import { lastReadings } from '../vitals-form/vitals-form-fields';
import { goalFigures } from './goal-deck-figures';
import { goalFileBanners, goalPaceBanners, goalTargetBanners } from './goal-deck-safety';
import {
  goalAsTry,
  goalChanged,
  goalPayload,
  goalProblems,
  goalStart,
  goalWeightKg,
  startWeightSource,
  type GoalErrors,
  type GoalFieldId,
  type GoalStart,
  type GoalValues,
} from './goal-deck-values';
import { GOAL_WORDS, GoalChangedError, goalHeld, goalKept } from './goal-save';

const READY_FOCUS_MS = 60;
const BLANK: GoalStart = {
  filed: { start: null, target: null },
  values: {
    activity: null,
    preset: null,
    rate: 'STANDARD',
    targetKcal: null,
    target: '',
    start: '',
  },
};

type Target = {
  focus: (options?: FocusOptions) => void;
  scrollIntoView?: (options: ScrollIntoViewOptions) => void;
} | null;

export const useGoalForm = ({ clientId, direct }: { clientId: string; direct: boolean }) => {
  const me = useMe();
  const config = usePublicConfig();
  const detail = useClientDetail(clientId);
  const vitals = useVitals(clientId);
  const { weight, length } = unitPrefsFrom(me.data, config.data);
  const units = { weight, length };
  const [today] = useState(() => todayCalendarDate());
  const [opened, setOpened] = useState<GoalStart | null>(null);
  const [edits, setEdits] = useState<Partial<GoalValues>>({});
  const [errors, setErrors] = useState<GoalErrors>({});
  const [startOpen, setStartOpen] = useState(false);
  const [say, setSay] = useState('');
  const [alert, setAlert] = useState('');
  const [phase, setPhase] = useState<GdGoPhase>('idle');
  const primary = useRef<HTMLElement>(null);
  const targets = useRef<Partial<Record<GoalFieldId, Target>>>({});

  const failed = me.isError || config.isError || detail.isError || vitals.isError;
  const loaded =
    me.isSuccess && config.isSuccess && detail.data !== undefined && vitals.data !== undefined;
  const start = opened ?? BLANK;
  const ready = opened !== null;
  const values = { ...start.values, ...edits };
  const client = detail.data?.client;
  const goal = detail.data?.goal ?? null;
  const name = client?.name ?? '';
  const first = name.split(' ')[0] ?? name;
  const changed = goalChanged(values, start.values);
  const startKg = goalWeightKg(values.start, start.filed.start, units);
  const targetKg = goalWeightKg(values.target, start.filed.target, units);
  const noAge = ready && ageYearsFromDob(client?.dob) === null;
  const floors = noAge
    ? null
    : targetWeightFloors(client?.heightCm ?? null, client?.dob ?? null, today);
  const figures = goalFigures(client, values, startKg, targetKg, config.data);
  const mayHold =
    values.preset === 'MAINTAIN' &&
    values.target.trim() === '' &&
    startKg !== null &&
    lowTargetProblem(startKg, floors, units.weight) === undefined;

  const form = useTaskForm({
    clientId,
    direct,
    dirty: changed && phase !== 'success',
    saving: phase === 'waiting',
    onDiscard: () => save.drop(isSent),
  });
  const place = `/clients/${clientId}/goal/new`;
  const at = me.data === undefined ? null : { coachId: me.data.userId, place };
  const held = useSaveActiveGoalHeld(clientId, goalHeld, {
    place: { name: 'goal', href: place },
    words: {
      failed: GOAL_WORDS.notSaved,
      unsure: GOAL_WORDS.maybeSaved,
      saved: `Goal saved for ${first}`,
    },
    isRepeatSafe: true,
  });
  const save = useTaskFormSave({
    clientId,
    at,
    store: goalKept,
    refresh: held.refresh,
    form,
    setPhase,
  });
  const isSent = (phase === 'waiting' && !save.checking) || form.unsure;
  if (loaded && opened === null) {
    setOpened(goalStart(detail.data, config.data, units));
    const kept = at === null ? undefined : goalKept.read(at);
    if (kept !== undefined && isSameUnits(kept.typed.units, units)) {
      setEdits(kept.typed.edits);
      if (kept.typed.edits.start !== undefined) setStartOpen(true);
      save.restore(kept);
    }
  }

  const goTo = (id: GoalFieldId) =>
    setTimeout(() => {
      const el = targets.current[id];
      el?.focus({ preventScroll: true });
      el?.scrollIntoView?.({ block: 'center', behavior: form.reduced ? 'auto' : 'smooth' });
    }, 0);

  const birthDate = useBirthDate({
    clientId,
    onFile: client?.dob ?? null,
    goalHref: null,
    isPlace: false,
    onGo: () => undefined,
    onAdded: () => {
      save.setFailure(null);
      goTo('activity');
    },
  });

  const scheduleReadyFocus = useEffectEvent(() => {
    if (!form.desktop) return undefined;
    const timer = setTimeout(
      () => targets.current.activity?.focus({ preventScroll: true }),
      READY_FOCUS_MS,
    );
    return () => clearTimeout(timer);
  });
  useEffect(
    function focusActivityWhenReady() {
      if (!ready) return undefined;
      return scheduleReadyFocus();
    },
    [ready],
  );

  const edit = (next: Partial<GoalValues>, id?: GoalFieldId) => {
    setEdits((now) => ({ ...now, ...next }));
    if (id !== undefined)
      setErrors((now) => Object.fromEntries(Object.entries(now).filter(([key]) => key !== id)));
    save.setFailure(null);
  };

  const submit = async () => {
    if (phase !== 'idle') return;
    const outdated =
      goal?.targetKcal != null &&
      figures.preview !== null &&
      figures.preview.targetKcal !== goal.targetKcal;
    const nothingToSave = !changed && !form.unsure && !outdated;
    const problems = goalProblems(values, start, units, nothingToSave ? null : floors);
    setErrors(problems.errors);
    setAlert(problems.alert);
    if (problems.first !== null) {
      if (problems.errors.start !== undefined) setStartOpen(true);
      goTo(problems.first);
      return;
    }
    if (noAge) {
      const words = {
        title: 'A goal needs a date of birth',
        sentence: `Add ${first}'s date of birth, then set the goal.`,
        retry: false,
      };
      save.setFailure(words);
      setAlert(`${words.title}. ${words.sentence}`);
      return;
    }
    if (nothingToSave) {
      save.forget();
      form.leave(() => undefined);
      return;
    }
    const body = goalPayload(values, start, units);
    if (body === null) throw new Error('goal form: a checked goal has no payload');
    setSay('Saving');
    const saved = await save.send({
      typed: { edits, units },
      request: (sent) =>
        held.save({
          ...sent,
          body,
          own: { values, startKg, targetKg },
          opened: goalAsTry(start),
          startOf: (filed) => goalStart(filed, config.data, units),
        }),
      said: () => `Goal saved for ${first}`,
      onStopped: (error) => {
        if (error instanceof GoalChangedError) setOpened(error.newest);
      },
    });
    setSay(saved ? 'Saved' : '');
    if (!saved && !form.isLeaving() && !form.isAskingToLeave())
      setTimeout(() => primary.current?.querySelector<HTMLElement>('[role=button]')?.focus(), 0);
  };

  return {
    form,
    save,
    phase,
    units,
    name,
    first,
    values,
    errors,
    figures,
    startKg,
    holdKg: mayHold ? startKg : null,
    ready,
    say,
    alert,
    primary,
    editing: goal !== null,
    state: ready ? ('ready' as const) : failed ? ('failed' as const) : ('loading' as const),
    retry: () => {
      for (const query of [me, config, detail, vitals]) if (query.isError) void query.refetch();
    },
    submit: () => void submit(),
    leaving: isSent
      ? leaveSent(`The changes to ${first}'s goal may still be saved.`)
      : leaveUnsent(`The changes to ${first}'s goal will not be saved.`),
    birthDate,
    fileBanners: ready ? goalFileBanners(client?.medicalFlags ?? null, noAge, first) : [],
    paceBanners: [
      ...goalPaceBanners(figures.preview, figures.pace?.sexFloorKcal),
      ...goalTargetBanners(targetKg, floors, units),
    ],
    startField: startOpen || (ready && start.filed.start === null),
    startSource: startWeightSource(
      startKg,
      goal?.startWeightKg,
      lastReadings(vitals.data?.items ?? []).weight,
      today,
    ),
    openStart: () => {
      setStartOpen(true);
      goTo('start');
    },
    edit,
    target: (id: GoalFieldId) => (el: Target) => {
      targets.current[id] = el;
    },
    enterFromTarget: () => {
      const next = targets.current.start;
      if (next == null) void submit();
      else goTo('start');
    },
  };
};

export type GoalForm = ReturnType<typeof useGoalForm>;

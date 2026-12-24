'use client';

import { useEffect, useRef, useState } from 'react';
import type { ApiError, SaveActiveGoalInput } from '@gymos/contracts';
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
import { useBirthDate } from '../client-birth-date/use-birth-date';
import type { TaskFormAlertWords } from '../task-form/task-form-alert';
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
  isSameGoal,
  startWeightSource,
  type GoalErrors,
  type GoalFieldId,
  type GoalStart,
  type GoalTry,
  type GoalValues,
} from './goal-deck-values';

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

const CHANGED_ELSEWHERE: TaskFormAlertWords = {
  title: 'The details changed since you opened this form.',
  sentence:
    'The form shows the newest ones, with your changes on top. Check them, then save again.',
  retry: false,
};

type Target = {
  focus: (options?: FocusOptions) => void;
  scrollIntoView?: (options: ScrollIntoViewOptions) => void;
} | null;

const refusalWords = (error: ApiError): TaskFormAlertWords | null => {
  if (error.code === 'NUTRITION_REFUSAL')
    return {
      title: 'Calories cannot support the minimum macros',
      sentence:
        'The safe calorie target cannot fit minimum protein and fat. Choose a gentler pace.',
      retry: false,
    };
  if (error.code === 'TARGET_WEIGHT_TOO_LOW')
    return { title: "The goal wasn't saved.", sentence: `${error.title}.`, retry: false };
  if (error.code === 'CLIENT_PROFILE_INCOMPLETE')
    return {
      title: "The goal wasn't saved.",
      sentence: 'Complete the client profile first (height and activity).',
      retry: false,
    };
  return null;
};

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
  const tries = useRef<GoalTry[]>([]);
  const targets = useRef<Partial<Record<GoalFieldId, Target>>>({});

  const failed = me.isError || config.isError || detail.isError || vitals.isError;
  const loaded =
    me.isSuccess && config.isSuccess && detail.data !== undefined && vitals.data !== undefined;
  if (loaded && opened === null) setOpened(goalStart(detail.data, config.data, units));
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
  });
  const held = useSaveActiveGoalHeld(clientId);
  const save = useTaskFormSave({
    operation: 'goal.saveActive',
    clientId,
    request: held.save,
    refresh: held.refresh,
    words: {
      notSaved: "The goal wasn't saved.",
      maybeSaved: 'The goal may not be saved.',
      serverRefused: "The server didn't save it.",
      saved: `Goal saved for ${first}`,
    },
    refusal: refusalWords,
    form,
    setPhase,
  });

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
    onGo: () => undefined,
    onAdded: () => {
      save.setFailure(null);
      goTo('activity');
    },
  });

  useEffect(() => {
    if (!ready || !form.desktop) return undefined;
    const timer = setTimeout(
      () => targets.current.activity?.focus({ preventScroll: true }),
      READY_FOCUS_MS,
    );
    return () => clearTimeout(timer);
  }, [ready]);

  const edit = (next: Partial<GoalValues>, id?: GoalFieldId) => {
    setEdits((now) => ({ ...now, ...next }));
    if (id !== undefined)
      setErrors((now) => Object.fromEntries(Object.entries(now).filter(([key]) => key !== id)));
    save.setFailure(null);
  };

  const sendOver = async (body: SaveActiveGoalInput) => {
    const filed = await save.read(held.filed);
    if (filed === null) return false;
    const newest = goalStart(filed, config.data, units);
    if (!form.unsure) tries.current = [];
    const known = [goalAsTry(start), ...tries.current];
    if (!known.some((one) => isSameGoal(goalAsTry(newest), one))) {
      if (!save.isHere()) return save.stop(new Error('left before a changed goal was checked'));
      setOpened(newest);
      setPhase('idle');
      save.setFailure(CHANGED_ELSEWHERE);
      return false;
    }
    tries.current.push({ values, startKg, targetKg });
    return save.send(body);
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
      form.leave(() => undefined);
      return;
    }
    const body = goalPayload(values, start, units);
    if (body === null) throw new Error('goal form: a checked goal has no payload');
    setSay('Saving');
    const saved = await sendOver(body);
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
    leaving:
      (phase === 'waiting' && !save.checking) || form.unsure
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

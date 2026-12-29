'use client';

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { DietaryPreview, Food, Restriction } from '@gymos/contracts';
import { useDebouncedValue } from '@gymos/platform';
import type { GdGoPhase } from '@gymos/ui';
import { useClientDetail, useDietaryPreview, useMe, usePutDietaryHeld } from '../../api';
import { leaveSent, leaveUnsent } from '../task-form/task-form-leaving';
import { useTaskForm } from '../task-form/use-task-form';
import { useTaskFormSave } from '../task-form/use-task-form-save';
import {
  dietaryApplied,
  dietaryChanged,
  dietaryToggled,
  NO_EDITS,
  type DietaryEdits,
} from './dietary-edits';
import { dietaryHoldWords, dietaryImpactBanner } from './dietary-impact';
import {
  DIETARY_WORDS,
  dietaryHeld,
  dietaryKept,
  DietaryRebasedError,
  isDietaryChangedElsewhere,
  PlanHoldError,
  type DietaryAnswer,
} from './dietary-save';

const READY_FOCUS_MS = 60;
const PREVIEW_PAUSE_MS = 250;
const SAVED = 'Dietary profile saved';
const savedAndHeld = (plan: DietaryPreview['plan']) =>
  plan === null ? SAVED : `${SAVED}. Plan v${plan.version} now needs review.`;
const NO_WORDS = { title: '', line: '' };

const foodItem = (food: Food): Restriction => ({
  type: 'PREFERRED',
  code: `preferred:${food.id}`,
  note: food.name,
});

export const useDietaryForm = ({ clientId, direct }: { clientId: string; direct: boolean }) => {
  const detail = useClientDetail(clientId);
  const [edits, setEdits] = useState<DietaryEdits>(NO_EDITS);
  const [phase, setPhase] = useState<GdGoPhase>('idle');
  const [hold, setHold] = useState<DietaryPreview | null>(null);
  const [holdWords, setHoldWords] = useState(NO_WORDS);
  const [foodsOpen, setFoodsOpen] = useState(false);
  const [say, setSay] = useState('');
  const primary = useRef<HTMLElement>(null);
  const addFood = useRef<HTMLButtonElement>(null);
  const [isOpened, setIsOpened] = useState(false);

  const ready = detail.data !== undefined;
  const profile = detail.data?.dietaryProfile ?? null;
  const filed = useMemo(() => profile?.restrictions ?? [], [profile]);
  const list = useMemo(() => dietaryApplied(filed, edits), [filed, edits]);
  const changed = dietaryChanged(filed, edits);
  const name = detail.data?.client.name ?? '';
  const first = name.split(' ')[0] ?? name;
  const livePlan = detail.data?.plans.find((p) => p.status === 'PUBLISHED') ?? null;

  const asked = useDebouncedValue(changed && livePlan !== null ? list : null, PREVIEW_PAUSE_MS);
  const preview = useDietaryPreview(clientId, asked);

  const form = useTaskForm({
    clientId,
    direct,
    dirty: changed && phase !== 'success',
    saving: phase === 'waiting',
    onDiscard: () => save.drop(isSent),
  });
  const me = useMe();
  const place = `/clients/${clientId}/dietary`;
  const at = me.data === undefined ? null : { coachId: me.data.userId, place };
  const request = usePutDietaryHeld(clientId, dietaryHeld, {
    place: { name: 'dietary profile', href: place },
    words: {
      failed: DIETARY_WORDS.notSaved,
      unsure: DIETARY_WORDS.maybeSaved,
      saved: savedAndHeld(hold?.plan ?? null),
    },
    isRepeatSafe: true,
  });
  const saidOf = async (answer: DietaryAnswer) => {
    if (answer === null) return SAVED;
    if (!answer.mustReadPlan) return savedAndHeld(answer.plan);
    try {
      return savedAndHeld(await request.heldPlan());
    } catch (error) {
      console.error('[dietary.put] held plan not read', { clientId, error });
      return savedAndHeld(answer.plan);
    }
  };
  const save = useTaskFormSave({
    clientId,
    at,
    store: dietaryKept,
    refresh: request.refresh,
    form,
    setPhase,
  });
  const isSent = (phase === 'waiting' && !save.checking) || form.unsure;
  if (ready && at !== null && !isOpened) {
    setIsOpened(true);
    const kept = dietaryKept.read(at);
    if (kept !== undefined && edits === NO_EDITS) {
      setEdits(kept.typed.edits);
      save.restore(kept);
    }
  }

  const scheduleReadyFocus = useEffectEvent(() => {
    if (!form.desktop) return undefined;
    const timer = setTimeout(() => {
      const panel = form.ref.current;
      if (panel instanceof HTMLElement)
        panel.querySelector<HTMLElement>('.chip')?.focus({ preventScroll: true });
    }, READY_FOCUS_MS);
    return () => clearTimeout(timer);
  });
  useEffect(
    function focusFirstChipWhenReady() {
      if (!ready) return undefined;
      return scheduleReadyFocus();
    },
    [ready],
  );

  const focusSave = () =>
    setTimeout(() => primary.current?.querySelector<HTMLElement>('[role=button]')?.focus(), 0);

  const submit = async (agreed: DietaryPreview | null) => {
    if (phase !== 'idle') return;
    if (!changed && !form.unsure) {
      save.forget();
      form.leave(() => undefined);
      return;
    }
    setSay('Saving');
    const question = { isAsked: false };
    const saved = await save.send({
      typed: { edits },
      request: (sent) => request.save({ ...sent, agreed }),
      said: saidOf,
      onStopped: (error) => {
        if (error instanceof PlanHoldError) {
          question.isAsked = true;
          setHoldWords(dietaryHoldWords(error.impact));
          setHold(error.impact);
        } else if (error instanceof DietaryRebasedError) {
          setEdits(error.edits);
          save.forgetTry();
          request.refresh();
        } else if (isDietaryChangedElsewhere(error)) request.refresh();
      },
    });
    setSay(saved ? 'Saved' : '');
    if (!saved && !question.isAsked && !form.isLeaving() && !form.isAskingToLeave()) focusSave();
  };

  const toggle = (item: Restriction) => {
    if (phase !== 'idle') return;
    setEdits((now) => dietaryToggled(filed, now, item, form.unsure));
    save.setFailure(null);
  };
  const preferred = list.filter((r) => r.type === 'PREFERRED');

  return {
    form,
    save,
    phase,
    name,
    first,
    version: profile?.version ?? null,
    say,
    primary,
    state: ready ? ('ready' as const) : detail.isError ? ('failed' as const) : ('loading' as const),
    retry: () => void detail.refetch(),
    has: (code: string) => list.some((r) => r.code === code),
    toggle,
    submit: () => void submit(null),
    leaving: isSent
      ? leaveSent(`The changes to ${first}'s dietary profile may still be saved.`)
      : leaveUnsent(`The changes to ${first}'s dietary profile will not be saved.`),
    impact: dietaryImpactBanner(changed ? (preview.data ?? null) : null),
    foods: {
      items: preferred,
      open: foodsOpen,
      chosen: new Set(preferred.map((r) => r.code.replace(/^preferred:/, ''))),
      toggle: (food: Food) => toggle(foodItem(food)),
      addRef: addFood,
      remove: (item: Restriction) => {
        toggle(item);
        addFood.current?.focus({ preventScroll: true });
      },
      show: () => setFoodsOpen(true),
      hide: () => setFoodsOpen(false),
    },
    hold: {
      asking: hold !== null,
      words: holdWords,
      keep: () => setHold(null),
      save: () => {
        if (hold === null) return;
        setHold(null);
        void submit(hold);
      },
    },
  };
};

export type DietaryForm = ReturnType<typeof useDietaryForm>;

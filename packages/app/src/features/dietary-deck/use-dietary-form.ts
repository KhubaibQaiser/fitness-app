'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { DietaryPreview, Food, Restriction } from '@gymos/contracts';
import { useDebouncedValue } from '@gymos/platform';
import type { GdGoPhase } from '@gymos/ui';
import { useClientDetail, useDietaryPreview, usePutDietaryHeld } from '../../api';
import { leaveSent, leaveUnsent } from '../task-form/task-form-leaving';
import { useTaskForm } from '../task-form/use-task-form';
import { useTaskFormSave } from '../task-form/use-task-form-save';
import {
  dietaryApplied,
  dietaryAsShown,
  dietaryChanged,
  dietaryToggled,
  NO_EDITS,
  type DietaryEdits,
} from './dietary-edits';
import { dietaryHoldWords, dietaryImpactBanner, isSameImpact } from './dietary-impact';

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
  const tried = useRef<string[]>([]);
  const held = useRef<DietaryPreview['plan']>(null);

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
  });
  const request = usePutDietaryHeld(clientId);
  const save = useTaskFormSave({
    operation: 'dietary.put',
    clientId,
    request: request.save,
    refresh: request.refresh,
    words: {
      notSaved: "The dietary profile wasn't saved.",
      maybeSaved: 'The dietary profile may not be saved.',
      serverRefused: "The server didn't save it.",
      saved: SAVED,
    },
    form,
    setPhase,
  });

  useEffect(() => {
    if (!ready || !form.desktop) return undefined;
    const timer = setTimeout(() => {
      const panel = form.ref.current;
      if (panel instanceof HTMLElement)
        panel.querySelector<HTMLElement>('.chip')?.focus({ preventScroll: true });
    }, READY_FOCUS_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  const focusSave = () =>
    setTimeout(() => primary.current?.querySelector<HTMLElement>('[role=button]')?.focus(), 0);

  const lookAtNewest = async () => {
    const newest = await request.filed();
    const wanted = form.unsure ? dietaryAsShown(list, edits, tried.current) : edits;
    const isNew = dietaryChanged(newest, wanted);
    const next = dietaryApplied(newest, wanted);
    const added = next.filter((r) => !newest.some((n) => n.code === r.code)).map((r) => r.code);
    return {
      next,
      isNew,
      added,
      impact: isNew || form.unsure ? await request.preview(next) : null,
    };
  };

  const submit = async (agreed: DietaryPreview | null) => {
    if (phase !== 'idle') return;
    if (!changed && !form.unsure) {
      form.leave(() => undefined);
      return;
    }
    setSay('Saving');
    const found = await save.read(lookAtNewest);
    if (found === null) {
      setSay('');
      if (!form.isLeaving() && !form.isAskingToLeave()) focusSave();
      return;
    }
    const { next, isNew, added, impact } = found;
    const flags = impact?.planFlagged === true;
    if (!isNew && !flags) {
      save.succeed(savedAndHeld(impact?.plan === null ? held.current : null));
      setSay('Saved');
      return;
    }
    if (impact !== null && flags && (agreed === null || !isSameImpact(agreed, impact))) {
      if (!save.isHere()) {
        save.stop(new Error('left before the plan hold was confirmed'));
        return;
      }
      setPhase('idle');
      setSay('');
      setHoldWords(dietaryHoldWords(impact));
      setHold(impact);
      return;
    }
    if (!form.unsure) {
      tried.current = [];
      held.current = null;
    }
    tried.current.push(...added);
    if (impact !== null && flags) held.current = impact.plan;
    const saved = await save.send(next, savedAndHeld(flags ? held.current : null));
    setSay(saved ? 'Saved' : '');
    if (!saved) focusSave();
  };

  const toggle = (item: Restriction) => {
    if (phase !== 'idle') return;
    setEdits((now) => dietaryToggled(filed, now, item));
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
    leaving:
      (phase === 'waiting' && !save.checking) || form.unsure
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

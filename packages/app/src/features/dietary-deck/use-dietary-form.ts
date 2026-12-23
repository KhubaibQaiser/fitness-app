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
  dietaryChanged,
  dietaryToggled,
  NO_EDITS,
  type DietaryEdits,
} from './dietary-edits';
import { dietaryHoldWords, dietaryImpactBanner } from './dietary-impact';

const READY_FOCUS_MS = 60;
const PREVIEW_PAUSE_MS = 250;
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
  const [checking, setChecking] = useState(false);
  const [hold, setHold] = useState<{ list: Restriction[]; preview: DietaryPreview } | null>(null);
  const [holdWords, setHoldWords] = useState(NO_WORDS);
  const [foodsOpen, setFoodsOpen] = useState(false);
  const [say, setSay] = useState('');
  const primary = useRef<HTMLElement>(null);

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
  });
  const askingNow = useRef(form.asking);
  askingNow.current = form.asking;
  const held = usePutDietaryHeld(clientId);
  const save = useTaskFormSave({
    operation: 'dietary.put',
    clientId,
    request: held.save,
    refresh: held.refresh,
    words: {
      notSaved: "The dietary profile wasn't saved.",
      maybeSaved: 'The dietary profile may not be saved.',
      serverRefused: "The server didn't save it.",
      saved:
        hold?.preview.plan == null
          ? 'Dietary profile saved'
          : `Dietary profile saved. Plan v${hold.preview.plan.version} now needs review.`,
    },
    reduced: form.reduced,
    leave: form.leave,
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

  const send = async (next: Restriction[]) => {
    setSay('Saving');
    const saved = await save.send(next);
    setSay(saved ? 'Saved' : '');
    if (!saved) focusSave();
  };

  const submit = async () => {
    if (phase !== 'idle') return;
    if (!changed) {
      form.leave(() => undefined);
      return;
    }
    save.setFailure(null);
    setPhase('waiting');
    setChecking(true);
    setSay('Saving');
    let next: Restriction[];
    let answer: DietaryPreview | null;
    try {
      const fresh = await held.filed();
      next = dietaryApplied(fresh, edits);
      answer = dietaryChanged(fresh, edits) ? await held.preview(next) : null;
    } catch (error) {
      setChecking(false);
      setSay('');
      if (form.leaving()) return;
      save.stop(error);
      focusSave();
      return;
    }
    setChecking(false);
    if (askingNow.current || form.leaving()) {
      setPhase('idle');
      setSay('');
      return;
    }
    if (answer === null) {
      save.succeed();
      setSay('Saved');
      return;
    }
    if (answer.planFlagged) {
      if (!save.isHere()) {
        save.stop(new Error('left before the plan hold was confirmed'));
        return;
      }
      setPhase('idle');
      setSay('');
      setHoldWords(dietaryHoldWords(answer));
      setHold({ list: next, preview: answer });
      return;
    }
    await send(next);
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
    submit: () => void submit(),
    leaving:
      (phase === 'waiting' && !checking) || save.unsure
        ? leaveSent(`The changes to ${first}'s dietary profile may still be saved.`)
        : leaveUnsent(`The changes to ${first}'s dietary profile will not be saved.`),
    impact: dietaryImpactBanner(changed ? (preview.data ?? null) : null),
    foods: {
      items: preferred,
      open: foodsOpen,
      chosen: new Set(preferred.map((r) => r.code.replace(/^preferred:/, ''))),
      toggle: (food: Food) => toggle(foodItem(food)),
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
        void send(hold.list);
      },
    },
  };
};

export type DietaryForm = ReturnType<typeof useDietaryForm>;

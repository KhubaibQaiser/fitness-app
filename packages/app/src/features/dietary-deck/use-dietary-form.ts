'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, type DietaryPreview, type Food, type Restriction } from '@gymos/contracts';
import { useDebouncedValue } from '@gymos/platform';
import type { GdGoPhase } from '@gymos/ui';
import { useClientDetail, useDietaryPreview, usePutDietaryHeld } from '../../api';
import type { TaskFormAlertWords } from '../task-form/task-form-alert';
import { leaveSent, leaveUnsent } from '../task-form/task-form-leaving';
import { useTaskForm } from '../task-form/use-task-form';
import { useTaskFormSave } from '../task-form/use-task-form-save';
import {
  dietaryApplied,
  dietaryChanged,
  dietaryLabel,
  dietaryMayBeTakenOff,
  dietaryPutBack,
  dietaryRebased,
  dietaryToggled,
  dietaryUnsaved,
  NO_EDITS,
  type DietaryEdits,
  type DietaryTry,
} from './dietary-edits';
import { andList, dietaryHoldWords, dietaryImpactBanner, isSameImpact } from './dietary-impact';

const READY_FOCUS_MS = 60;
const PREVIEW_PAUSE_MS = 250;
const CHANGED_ELSEWHERE: TaskFormAlertWords = {
  title: "The dietary profile wasn't saved.",
  sentence: 'Someone else is changing it too. Everything you entered is still here.',
  retry: true,
};
const isChangedElsewhere = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'DIETARY_PROFILE_CHANGED';
const DETAILS_CHANGED: TaskFormAlertWords = {
  title: 'The details changed since you opened this form.',
  sentence: 'The form shows the newest ones. Check them, then save again.',
  retry: false,
};
const detailsChanged = (unsaved: readonly Restriction[]): TaskFormAlertWords =>
  unsaved.length === 0
    ? DETAILS_CHANGED
    : {
        ...DETAILS_CHANGED,
        sentence: `${andList.format(unsaved.map(dietaryLabel))} ${
          unsaved.length === 1 ? "isn't" : "aren't"
        } saved yet. Check the list, then save again.`,
      };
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
  const saidOf = async ({ planFlagged }: { planFlagged: boolean }, said: string) => {
    if (!planFlagged) return SAVED;
    try {
      return savedAndHeld(await request.heldPlan());
    } catch (error) {
      console.error('[dietary.put] held plan not read', { clientId, error });
      return said;
    }
  };
  const save = useTaskFormSave({
    operation: 'dietary.put',
    clientId,
    request: ({ restrictions, version }: DietaryTry) =>
      request.save({ restrictions: [...restrictions], version }),
    refresh: request.refresh,
    words: {
      notSaved: "The dietary profile wasn't saved.",
      maybeSaved: 'The dietary profile may not be saved.',
      serverRefused: "The server didn't save it.",
      saved: SAVED,
    },
    refusal: (error) => (isChangedElsewhere(error) ? CHANGED_ELSEWHERE : null),
    saidOf,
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
    const { version, restrictions: newest } = await request.filed();
    const tried = save.unsureBody();
    const isStillOut = tried !== null && tried.version === version;
    const hasMoved = tried !== null && !isStillOut;
    const putBack = hasMoved ? dietaryPutBack(newest, edits, tried.restrictions) : [];
    const mustCheck =
      putBack.length > 0 ||
      (hasMoved && dietaryMayBeTakenOff({ version, restrictions: newest }, edits, tried));
    const isNew = isStillOut || dietaryChanged(newest, edits);
    const next = dietaryApplied(newest, edits);
    return {
      next,
      newest,
      version,
      isNew,
      rebased: mustCheck ? dietaryRebased(newest, edits, putBack) : null,
      impact: !mustCheck && (isNew || form.unsure) ? await request.preview(next) : null,
    };
  };

  const isOpen = () => save.isHere() && !form.isLeaving() && !form.isAskingToLeave();

  const attempt = async (agreed: DietaryPreview | null, isFirst: boolean): Promise<boolean> => {
    const found = await save.read(lookAtNewest);
    if (found === null) {
      setSay('');
      if (isOpen()) focusSave();
      return false;
    }
    const { next, newest, version, isNew, rebased, impact } = found;
    if (rebased !== null) {
      setSay('');
      if (!save.isHere()) return save.stop(new Error('left before a changed list was checked'));
      setEdits(rebased);
      request.refresh();
      save.refuse(detailsChanged(dietaryUnsaved(newest, rebased)));
      focusSave();
      return false;
    }
    const flags = impact?.planFlagged === true;
    if (!isNew && !flags) {
      setSay('Saved');
      return save.succeed(savedAndHeld(impact?.plan === null ? held.current : null));
    }
    if (impact !== null && flags && (agreed === null || !isSameImpact(agreed, impact))) {
      if (!save.isHere()) return save.stop(new Error('left before the plan hold was confirmed'));
      setPhase('idle');
      setSay('');
      setHoldWords(dietaryHoldWords(impact));
      setHold(impact);
      return false;
    }
    if (!form.unsure) held.current = null;
    if (impact !== null && flags) held.current = impact.plan;
    const turn = { isRepeated: false };
    const saved = await save.send(
      { restrictions: next, version, madeFrom: newest },
      savedAndHeld(flags ? held.current : null),
      (error) => {
        if (!isChangedElsewhere(error)) return null;
        if (!isFirst || !isOpen()) {
          request.refresh();
          return null;
        }
        turn.isRepeated = true;
        return attempt(agreed, false);
      },
    );
    if (turn.isRepeated) return saved;
    setSay(saved ? 'Saved' : '');
    if (!saved) focusSave();
    return saved;
  };

  const submit = async (agreed: DietaryPreview | null) => {
    if (phase !== 'idle') return;
    if (!changed && !form.unsure) {
      form.leave(() => undefined);
      return;
    }
    setSay('Saving');
    await attempt(agreed, true);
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

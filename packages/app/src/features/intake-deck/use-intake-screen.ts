'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useWindowDimensions, type ScrollView, type View } from 'react-native';
import type { Food, IntakeDraftInput } from '@gymos/contracts';
import { useSafeAreaInsets } from '@gymos/platform';
import { toast, useReducedMotion, type SignatureStroke } from '@gymos/ui';
import {
  refreshOnboarded,
  useDraftClient,
  useIntakeDraft,
  useMe,
  usePublicConfig,
} from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock/gd-dock-hold';
import { onGdPanelSettled } from '../../glass-deck/gd-form-panel/gd-panel-settled';
import { gdPageNoteBox } from '../../glass-deck/gd-page-note-box';
import { useGdContentStart } from '../../glass-deck/use-gd-sidebar-compact';
import { formatRelativeTime } from '../../lib/format/dates';
import { defaultCountryFrom, unitPrefsFrom } from '../../lib/unit-prefs';
import { useUnitsChange } from '../../lib/use-units-change';
import { useAppRouter } from '../shell/use-app-router';
import { intakeFromDraft, intakeInUnits, intakeToDraft } from './intake-draft-data';
import { intakeHref, intakeKept } from './intake-failed-saves';
import { buildIntakeCalc } from './intake-preview';
import { buildSafety } from './intake-safety';
import { isDraftGone } from './intake-save-options';
import {
  validateIntakeStep,
  withNameTooLong,
  withoutMeasured,
  type IntakeErrors,
  type IntakeFieldId,
} from './intake-validate';
import {
  blankIntake,
  INTAKE_DRAFT_GONE,
  INTAKE_WARNING_MS,
  intakeCalled,
  intakeMayBeAdded,
  intakeStepName,
  intakeStepOf,
  isIntakeEntered,
  type IntakeStep,
  type IntakeValues,
} from './intake-values';
import { buildWorking } from './intake-working';
import { SIGN_AGAIN, useIntakeCreate } from './use-intake-create';
import { useIntakeLeave } from './use-intake-leave';
import { useIntakeSave, type IntakeGone } from './use-intake-save';
import type { IntakeVisit } from './use-intake-visit';

const FOCUS_MS = 200;

const STEP_AFTER: Record<IntakeStep, IntakeStep> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5 };
const STEP_BEFORE: Record<IntakeStep, IntakeStep> = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4 };

const goneWords = (gone: Exclude<IntakeGone, { is: 'found' }>) => {
  if (gone.is === 'gone') return INTAKE_DRAFT_GONE;
  return gone.is === 'client'
    ? `${gone.name} was already added. Check their answers.`
    : intakeMayBeAdded(gone.name);
};

const fieldsIn = (errors: IntakeErrors) =>
  Object.keys(errors).filter((k): k is IntakeFieldId => k in errors);

type Focusable = { focus: (options?: FocusOptions) => void };

export const useIntakeScreen = (visit: IntakeVisit) => {
  const router = useAppRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const config = usePublicConfig();
  const reduced = useReducedMotion();
  const mounted = useInBrowser();
  const { width } = useWindowDimensions();
  const desktop = mounted && width >= 1024;
  const insets = useSafeAreaInsets();
  const contentStart = useGdContentStart();
  const prefs = unitPrefsFrom(me.data, config.data);
  const defaultCountry = defaultCountryFrom(me.data, config.data);
  const isReady = me.data !== undefined && config.data !== undefined;
  const noSettings =
    (me.data === undefined && me.isError) || (config.data === undefined && config.isError);

  const [draft, setDraft] = useState<IntakeValues | null>(null);
  const [errors, setErrors] = useState<IntakeErrors>({});
  useUnitsChange(isReady ? prefs : null, (from, to) => {
    if (draft !== null) setDraft(intakeInUnits(draft, from, to));
    setErrors(withoutMeasured);
  });
  const isHidden = me.data === undefined || visit.isWaiting;
  const values = isHidden || draft === null ? blankIntake() : draft;
  const [step, setStep] = useState<IntakeStep>(1);
  const [reached, setReached] = useState<IntakeStep>(1);
  const [back, setBack] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [open, setOpen] = useState(false);
  const [say, setSay] = useState('');
  const [resumed, setResumed] = useState<string | null>(null);
  const resuming = visit.resumeId !== null && resumed === null;
  const stored = useIntakeDraft(resuming ? visit.resumeId : null);
  const gone = resuming && isDraftGone(stored.error);
  const madeClient = useDraftClient(gone ? visit.resumeId : null);
  const noClient = gone && madeClient.isError;
  const noDraft = resuming && stored.isError && (!gone || noClient);
  const failed = noSettings || noDraft;
  const loading = !failed && (!isReady || resuming || visit.isWaiting);
  const [alert, setAlert] = useState('');
  const [foodSheet, setFoodSheet] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const refusedField = useRef<IntakeFieldId | null>(null);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const paneRef = useRef<ComponentRef<typeof View>>(null);
  const noticeRef = useRef<HTMLElement | null>(null);
  const goRef = useRef<Focusable | null>(null);
  const addFoodRef = useRef<HTMLButtonElement | null>(null);
  const targets = useRef<Partial<Record<IntakeFieldId, Focusable | null>>>({});
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const today = useMemo(() => (mounted ? new Date() : null), [mounted]);
  const calc = today === null ? null : buildIntakeCalc(values, prefs, config.data, today);
  const bodyOf = (v: IntakeValues, at: IntakeStep) => ({ step: at, data: intakeToDraft(v, prefs) });
  const keptFor = (draftId: string | null) =>
    visit.coachId === null
      ? undefined
      : intakeKept.read({ coachId: visit.coachId, place: intakeHref(draftId) })?.input;
  const show = (shownValues: IntakeValues, at: IntakeStep) => {
    setDraft(shownValues);
    setStep(at);
    setReached(at);
  };
  const showKept = (kept: IntakeDraftInput, now: Date) => {
    show(intakeFromDraft(kept.data, prefs, now), intakeStepOf(kept.step));
    saving.recalled();
  };
  const leaveGoneDraft = (onScreen: boolean, gone: IntakeGone) => {
    if (gone.is === 'found') toast.success(`${gone.name} was already added.`);
    else if (gone.is === 'client' && !gone.isChanged) toast.success(`${gone.name} added`);
    else toast.warning(goneWords(gone), undefined, INTAKE_WARNING_MS);
    if (onScreen) router.replace('clientId' in gone ? `/clients/${gone.clientId}` : '/clients');
  };
  const saving = useIntakeSave(
    visit,
    loading || failed ? null : bodyOf(values, step),
    loading || failed ? null : bodyOf(blankIntake(), 1),
    leaveGoneDraft,
  );
  if (
    resuming &&
    isReady &&
    today !== null &&
    !failed &&
    !gone &&
    stored.data !== undefined &&
    !stored.isFetching
  ) {
    const at = intakeStepOf(stored.data.step);
    const restored = intakeFromDraft(stored.data.data, prefs, today);
    setResumed(stored.data.updatedAt);
    show(restored, at);
    saving.resumed(bodyOf(restored, at));
    const kept = keptFor(visit.resumeId);
    if (kept !== undefined) showKept(kept, today);
  }
  const isNewAndEmpty = visit.resumeId === null && !visit.isWaiting && draft === null;
  if (isNewAndEmpty && isReady && today !== null) {
    const kept = keptFor(null);
    if (kept !== undefined && queryClient.isMutating({ mutationKey: ['intake-draft-save'] }) === 0)
      showKept(kept, today);
  }
  useEffect(() => {
    if (visit.refused === null) return;
    const next = visit.refused === 'new' ? 'start a new intake' : 'open the other draft';
    const said = `${intakeCalled(values.name)} is not saved yet. Press Try again, then ${next}.`;
    toast.warning(said, undefined, INTAKE_WARNING_MS);
  }, [visit.refused]);
  const toldGone = useRef(false);
  useEffect(() => {
    if (!gone || toldGone.current || madeClient.isFetching || !madeClient.isSuccess) return;
    toldGone.current = true;
    const client = madeClient.data;
    if (client !== null) refreshOnboarded(queryClient, client.id, client.id);
    leaveGoneDraft(
      true,
      client === null ? { is: 'gone' } : { is: 'found', clientId: client.id, name: client.name },
    );
  }, [gone, madeClient.isFetching, madeClient.isSuccess]);
  const working = buildWorking(values, calc, prefs, today);
  const safety = today === null ? [] : buildSafety(values, calc, today, prefs);

  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const node: unknown = scrollRef.current?.getScrollableNode();
    if (!(node instanceof HTMLElement)) return undefined;
    const onScroll = () => setStuck(node.scrollTop > 4);
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => node.removeEventListener('scroll', onScroll);
  }, [mounted, loading]);

  useEffect(() => {
    setGdDockHold({ away: true, guard: null });
    return releaseGdDockHold;
  }, []);
  const [footAsked, setFootAsked] = useState(0);
  useEffect(() => {
    const pane: unknown = paneRef.current;
    if (footAsked === 0 || !(pane instanceof HTMLElement)) return undefined;
    return onGdPanelSettled(pane, () => {
      setFootAsked(0);
      scrollRef.current?.scrollToEnd({ animated: !reduced });
    });
  }, [footAsked]);
  const showFoot = () => setFootAsked((n) => n + 1);
  const creation = useIntakeCreate({
    saving,
    values,
    prefs,
    defaultCountry,
    today,
    refusal: calc?.preview.safetyIssue?.title ?? null,
    onStart: () => {
      setAlert('');
      setSay('Creating the client.');
    },
    onProblems: (found, { step: at }) => {
      setAlert('');
      goTo(at, { errors: found });
      setBack(at < 5);
    },
    onUnsigned: (sentence) => {
      setErrors({ signature: sentence });
      setAlert(`${sentence.replace(/\.$/, '')}.`);
      targets.current.signature?.focus({ preventScroll: true });
      showFoot();
    },
    onFailed: ({ title, line }) => {
      setAlert(`${title} ${line}`);
      goRef.current?.focus({ preventScroll: true });
      showFoot();
    },
    openClient: (clientId) => router.replace(`/clients/${clientId}`),
  });
  const isCreating = creation.phase !== 'idle';
  const leaving = useIntakeLeave({
    saving,
    isEntered: !isCreating && draft !== null && !isHidden && isIntakeEntered(draft),
    onAsk: () => setFoodSheet(false),
    leave: () => router.replace('/clients'),
  });
  useEffect(
    () => () => {
      if (focusTimer.current !== null) clearTimeout(focusTimer.current);
    },
    [],
  );

  useLayoutEffect(() => {
    if (refusedField.current === null) return;
    targets.current[refusedField.current]?.focus();
    refusedField.current = null;
  }, [refusals]);

  const edit = (patch: Partial<IntakeValues>, cleared: readonly IntakeFieldId[] = []) => {
    if (loading || isCreating) return;
    setDraft((was) => ({ ...(was ?? blankIntake()), ...patch }));
    if (cleared.some((id) => errors[id] !== undefined)) {
      setErrors((was) => {
        const left = Object.entries(was).filter(([id]) => !cleared.some((c) => c === id));
        return Object.fromEntries(left);
      });
    }
  };

  const choose = (patch: Partial<IntakeValues>, cleared: readonly IntakeFieldId[] = []) => {
    edit(patch, cleared);
    saving.save(bodyOf({ ...values, ...patch }, step));
  };

  const preferred = values.dietary.filter((r) => r.type === 'PREFERRED');
  const toggleFood = (food: Food) => {
    const code = `preferred:${food.id}`;
    choose({
      dietary: values.dietary.some((r) => r.code === code)
        ? values.dietary.filter((r) => r.code !== code)
        : [...values.dietary, { type: 'PREFERRED', code, note: food.name }],
    });
  };

  const focusLater = (focus: () => void) => {
    if (focusTimer.current !== null) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(focus, reduced ? 0 : FOCUS_MS);
  };

  const goTo = (
    next: IntakeStep,
    opts: { force?: boolean; keepBack?: boolean; errors?: IntakeErrors } = {},
  ) => {
    const isRefused = opts.errors !== undefined;
    const isHeld = loading || isCreating || (next > reached && opts.force !== true);
    if (isHeld && !isRefused) return;
    if (!isRefused) creation.forget();
    setFootAsked(0);
    saving.save(bodyOf(values, next));
    setDirection(next >= step ? 1 : -1);
    setStep(next);
    setReached((r) => (next > r ? next : r));
    setErrors(opts.errors ?? {});
    if (opts.keepBack !== true) setBack(false);
    const isSigningAgain = next === 5 && creation.isStale;
    setSay(`Step ${next} of 5, ${intakeStepName(next)}${isSigningAgain ? `. ${SIGN_AGAIN}` : ''}`);
    if (isSigningAgain) showFoot();
    scrollRef.current?.scrollTo({ y: 0, animated: !reduced });
    focusLater(() => {
      const field = fieldsIn(opts.errors ?? {})[0];
      const refused = noticeRef.current ?? (field === undefined ? null : targets.current[field]);
      const pane: unknown = (isRefused ? refused : null) ?? paneRef.current;
      if (pane instanceof HTMLElement) pane.focus({ preventScroll: true });
    });
  };

  const next = () => {
    if (loading || isCreating) return;
    const problemsAt = (at: IntakeStep) =>
      validateIntakeStep(at, values, prefs, defaultCountry, today);
    const here = problemsAt(step);
    const isHere = fieldsIn(here).length > 0;
    const found = isHere || !back ? here : problemsAt(3);
    const ids = fieldsIn(found);
    if (ids.length > 0) {
      creation.forget();
      const sentences = ids.map((id) => found[id]?.replace(/\.$/, '')).join('. ');
      setAlert(`${ids.length > 1 ? `${ids.length} problems. ` : ''}${sentences}.`);
      if (!isHere) {
        goTo(3, { errors: found, keepBack: true });
        return;
      }
      setErrors(found);
      setRefusals((n) => n + 1);
      refusedField.current = ids[0] ?? null;
      return;
    }
    setAlert('');
    if (back) {
      goTo(5, { force: true });
      return;
    }
    if (step < 5) goTo(STEP_AFTER[step], { force: true });
    else creation.create();
  };

  return {
    mounted,
    reduced,
    desktop,
    loading,
    resuming: resuming || visit.isWaiting,
    failed,
    noteBox: gdPageNoteBox(desktop ? contentStart : null, insets.bottom),
    failure: noDraft
      ? {
          title: 'Could not load this draft',
          line: `Check your connection, then try again.${noClient ? '' : ' The draft is safe.'}`,
        }
      : { title: 'Could not load the intake', line: 'Check your connection, then try again.' },
    resumedAt:
      resumed === null || today === null || visit.isWaiting
        ? null
        : formatRelativeTime(resumed, today),
    saveState: saving.state,
    saveAlert: leaving.isAsking ? '' : saving.alert,
    retrySave: saving.retry,
    leaveField: () => saving.save(bodyOf(values, step)),
    retry: () => {
      if (noClient) void madeClient.refetch();
      else if (noDraft) void stored.refetch();
      if (me.isError) void me.refetch();
      if (config.isError) void config.refetch();
    },
    prefs,
    values,
    edit,
    choose,
    errors: withNameTooLong(
      creation.isStale ? { ...errors, signature: SIGN_AGAIN } : errors,
      values,
    ),
    step: visit.isWaiting ? 1 : step,
    reached: visit.isWaiting ? 1 : reached,
    back: back && !visit.isWaiting,
    direction,
    today,
    calc,
    working,
    safety,
    stuck: stuck && !desktop,
    open,
    toggleOpen: () => setOpen((o) => !o),
    say,
    alert,
    scrollRef,
    paneRef,
    refusals,
    foodSheet,
    openFoodSheet: () => setFoodSheet(true),
    closeFoodSheet: () => {
      setFoodSheet(false);
      addFoodRef.current?.focus();
    },
    addFoodRef,
    preferred,
    preferredIds: new Set(preferred.map((r) => r.code.replace(/^preferred:/, ''))),
    toggleFood,
    target: (id: IntakeFieldId) => (el: Focusable | null) => {
      targets.current[id] = el;
    },
    creation,
    isCreating,
    noticeRef,
    goRef,
    signPad: (png: string | null, strokes: SignatureStroke[] = []) => {
      creation.sign(png, strokes);
      if (png !== null) setErrors({});
    },
    next,
    goBack: () => goTo(STEP_BEFORE[step]),
    goTo: (n: IntakeStep) => goTo(n),
    editStep: (n: IntakeStep) => {
      goTo(n, { keepBack: true });
      setBack(true);
    },
    close: leaving.close,
    leaving,
  };
};

export type IntakeModel = ReturnType<typeof useIntakeScreen>;

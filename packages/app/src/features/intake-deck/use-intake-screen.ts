'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useWindowDimensions, type ScrollView, type View } from 'react-native';
import type { Food } from '@gymos/contracts';
import { toast, useReducedMotion } from '@gymos/ui';
import {
  refreshOnboarded,
  useDraftClient,
  useIntakeDraft,
  useMe,
  usePublicConfig,
} from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock-hold';
import { onGdPanelSettled } from '../../glass-deck/gd-panel-settled';
import { formatRelativeTime } from '../../lib/format/dates';
import { defaultCountryFrom, unitPrefsFrom } from '../../lib/unit-prefs';
import { useAppRouter } from '../shell/use-app-router';
import { intakeFromDraft, intakeToDraft } from './intake-draft-data';
import { buildIntakeCalc } from './intake-preview';
import { buildSafety } from './intake-safety';
import { isDraftGone } from './intake-save-options';
import { validateIntakeStep, type IntakeErrors, type IntakeFieldId } from './intake-validate';
import {
  blankIntake,
  INTAKE_DRAFT_GONE,
  INTAKE_WARNING_MS,
  intakeCalled,
  intakeStepName,
  intakeStepOf,
  isIntakeEntered,
  type IntakeStep,
  type IntakeValues,
} from './intake-values';
import { buildWorking } from './intake-working';
import { useIntakeCreate } from './use-intake-create';
import { useIntakeLeave } from './use-intake-leave';
import { useIntakeSave, type IntakeGone } from './use-intake-save';
import type { IntakeVisit } from './use-intake-visit';

/** Focus goes to the pane this long into a step change (design 7.2). */
const FOCUS_MS = 200;

const STEP_AFTER: Record<IntakeStep, IntakeStep> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5 };
const STEP_BEFORE: Record<IntakeStep, IntakeStep> = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4 };

const goneWords = (gone: Exclude<IntakeGone, { is: 'found' }>) => {
  if (gone.is === 'gone') return INTAKE_DRAFT_GONE;
  return gone.is === 'client'
    ? `${gone.name} was already added. Your last changes were not saved.`
    : `${gone.name} may already be added. Check Clients before you start again.`;
};

/** What the screen focuses to show a failing field: an input, a choice's button or a wrapper holding one. */
type Focusable = { focus: (options?: FocusOptions) => void };

/**
 * The intake's model (docs/revamp/design/intake/design.md): the coach's answers, the step on screen and the
 * furthest reached, each step's problems, the working from the shipped preview, and every action: Continue,
 * Back, a step chosen in the control or the working, Edit from the review and back to it, and the words the
 * live and alert regions say. The draft of the visit is resumed here and saved by `useIntakeSave`; the signature
 * and create are `useIntakeCreate`'s.
 */
export const useIntakeScreen = (visit: IntakeVisit) => {
  const router = useAppRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const config = usePublicConfig();
  const reduced = useReducedMotion();
  const mounted = useInBrowser();
  const { width } = useWindowDimensions();
  // The server has no window width: the first paint is the phone's words, then the real width's (React, hydrateRoot).
  const desktop = mounted && width >= 1024;
  const prefs = unitPrefsFrom(me.data, config.data);
  const defaultCountry = defaultCountryFrom(me.data, config.data);
  const isReady = me.data !== undefined && config.data !== undefined;
  const noSettings =
    (me.data === undefined && me.isError) || (config.data === undefined && config.isError);

  const [draft, setDraft] = useState<IntakeValues | null>(null);
  const isHidden = me.data === undefined || visit.isWaiting;
  const values = isHidden || draft === null ? blankIntake(prefs.height) : draft;
  const [step, setStep] = useState<IntakeStep>(1);
  const [reached, setReached] = useState<IntakeStep>(1);
  const [back, setBack] = useState(false);
  const [errors, setErrors] = useState<IntakeErrors>({});
  const [direction, setDirection] = useState<1 | -1>(1);
  const [open, setOpen] = useState(false);
  const [say, setSay] = useState('');
  // A draft from the address is read once: after that the form is ahead of the server.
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

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const paneRef = useRef<ComponentRef<typeof View>>(null);
  const noticeRef = useRef<HTMLElement | null>(null);
  const goRef = useRef<Focusable | null>(null);
  const addFoodRef = useRef<HTMLButtonElement | null>(null);
  const targets = useRef<Partial<Record<IntakeFieldId, Focusable | null>>>({});
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Today is read in the browser only: the static prerender refuses a clock read during render (ADR-0028 W4).
  const today = useMemo(() => (mounted ? new Date() : null), [mounted]);
  const calc = today === null ? null : buildIntakeCalc(values, prefs, config.data, today);
  const bodyOf = (v: IntakeValues, at: IntakeStep) => ({ step: at, data: intakeToDraft(v, prefs) });
  const leaveGoneDraft = (onScreen: boolean, gone: IntakeGone) => {
    if (gone.is === 'found') toast.success(`${gone.name} was already added.`);
    else if (gone.is === 'client' && !gone.isChanged) toast.success(`${gone.name} added`);
    else toast.warning(goneWords(gone), undefined, INTAKE_WARNING_MS);
    if (onScreen) router.replace('clientId' in gone ? `/clients/${gone.clientId}` : '/clients');
  };
  const saving = useIntakeSave(
    visit,
    loading || failed ? null : bodyOf(values, step),
    loading || failed ? null : bodyOf(blankIntake(prefs.height), 1),
    leaveGoneDraft,
  );
  // The draft has arrived: its step and every field, unsigned (O438).
  if (resuming && isReady && !failed && !gone && stored.data !== undefined && !stored.isFetching) {
    const at = intakeStepOf(stored.data.step);
    const restored = intakeFromDraft(stored.data.data, prefs);
    setResumed(stored.data.updatedAt);
    setDraft(restored);
    setStep(at);
    setReached(at);
    saving.resumed(bodyOf(restored, at));
  }
  useEffect(() => {
    if (visit.refused === null) return;
    const next = visit.refused === 'new' ? 'start a new intake' : 'open the other draft';
    const said = `${intakeCalled(values.name)} is not saved yet. Press Retry, then ${next}.`;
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
  const working = buildWorking(values, calc, prefs);
  const safety = today === null ? [] : buildSafety(values, calc, today);

  // The pinned working takes its fill once the page has scrolled 4 px (5.5, 7.12); the phone only.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const node: unknown = scrollRef.current?.getScrollableNode();
    if (!(node instanceof HTMLElement)) return undefined;
    const onScroll = () => setStuck(node.scrollTop > 4);
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => node.removeEventListener('scroll', onScroll);
  }, [mounted, loading]);

  // The phone dock steps away while the intake is open; the action bar takes its place (shared 9.44, O295).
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
      setAlert(`${sentence}.`);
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

  const edit = (patch: Partial<IntakeValues>, cleared: readonly IntakeFieldId[] = []) => {
    // Nothing is pressable while a draft is on its way, by keyboard either (section 6).
    if (loading || isCreating) return;
    setDraft((was) => ({ ...(was ?? blankIntake(prefs.height)), ...patch }));
    if (cleared.some((id) => errors[id] !== undefined)) {
      setErrors((was) => {
        const left = Object.entries(was).filter(([id]) => !cleared.some((c) => c === id));
        return Object.fromEntries(left);
      });
    }
  };

  /** A choice, a switch or a chip saves when pressed; typing saves when its field is left (O437). */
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
    setSay(`Step ${next} of 5, ${intakeStepName(next)}`);
    scrollRef.current?.scrollTo({ y: 0, animated: !reduced });
    // The pane, or the error summary, takes focus without moving the page, which has scrolled to its top (7.2).
    focusLater(() => {
      const pane: unknown = (isRefused ? noticeRef.current : null) ?? paneRef.current;
      if (pane instanceof HTMLElement) pane.focus({ preventScroll: true });
    });
  };

  const next = () => {
    if (loading || isCreating) return;
    const found = validateIntakeStep(step, values, prefs, defaultCountry);
    const ids = Object.keys(found).filter((k): k is IntakeFieldId => k in found);
    if (ids.length > 0) {
      creation.forget();
      setErrors(found);
      const sentences = ids.map((id) => found[id]).join('. ');
      setAlert(`${ids.length > 1 ? `${ids.length} problems. ` : ''}${sentences}.`);
      const first = ids[0];
      if (first !== undefined) targets.current[first]?.focus();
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
    failure: noDraft
      ? {
          title: 'Could not load this draft',
          line: `Check your connection, then try again.${noClient ? '' : ' The draft is safe.'}`,
        }
      : { title: 'Could not load the intake', line: 'Check your connection, then try again.' },
    /** When the resumed draft was last saved, in words; null for a new intake (5.15). */
    resumedAt: resumed === null || today === null ? null : formatRelativeTime(resumed, today),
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
    errors,
    step,
    reached,
    back,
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
    // The food search sheet (5.22) is drawn at the screen root: the form panel's glass would box it.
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
    /** Registers the control the screen focuses when this field fails (design section 6). */
    target: (id: IntakeFieldId) => (el: Focusable | null) => {
      targets.current[id] = el;
    },
    creation,
    isCreating,
    noticeRef,
    goRef,
    signPad: (png: string | null) => {
      creation.sign(png);
      if (png !== null) setErrors({});
    },
    next,
    goBack: () => goTo(STEP_BEFORE[step]),
    goTo: (n: IntakeStep) => goTo(n),
    /** Edit from the review: that step, with "Back to review" and no Back (5.12). */
    editStep: (n: IntakeStep) => {
      goTo(n, { keepBack: true });
      setBack(true);
    },
    close: leaving.close,
    leaving,
  };
};

export type IntakeModel = ReturnType<typeof useIntakeScreen>;

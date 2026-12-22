'use client';

import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useWindowDimensions, type ScrollView, type View } from 'react-native';
import type { Food } from '@gymos/contracts';
import { useReducedMotion } from '@gymos/ui';
import { useMe, usePublicConfig } from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock-hold';
import { defaultCountryFrom, unitPrefsFrom } from '../../lib/unit-prefs';
import { useAppRouter } from '../shell/use-app-router';
import { buildIntakeCalc } from './intake-preview';
import { buildSafety } from './intake-safety';
import { validateIntakeStep, type IntakeErrors, type IntakeFieldId } from './intake-validate';
import { blankIntake, intakeStepName, type IntakeStep, type IntakeValues } from './intake-values';
import { buildWorking } from './intake-working';

/** Focus goes to the pane this long into a step change (design 7.2). */
const FOCUS_MS = 200;

const STEP_AFTER: Record<IntakeStep, IntakeStep> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5 };
const STEP_BEFORE: Record<IntakeStep, IntakeStep> = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4 };

/** What the screen focuses to show a failing field: an input, a choice's button or a wrapper holding one. */
type Focusable = { focus: (options?: FocusOptions) => void };

/**
 * The intake's model (docs/revamp/design/intake/design.md): the coach's answers, the step on screen and the
 * furthest reached, each step's problems, the working from the shipped preview, and every action: Continue,
 * Back, a step chosen in the control or the working, Edit from the review and back to it, and the words the
 * live and alert regions say. Drafts, the close question, the signature and create arrive in later pull requests.
 */
export const useIntakeScreen = () => {
  const router = useAppRouter();
  const me = useMe();
  const config = usePublicConfig();
  const reduced = useReducedMotion();
  const mounted = useInBrowser();
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const prefs = unitPrefsFrom(me.data, config.data);
  const defaultCountry = defaultCountryFrom(me.data, config.data);
  const loading = me.isPending || config.isPending;
  const failed = !loading && (me.isError || config.isError);

  const [draft, setDraft] = useState<IntakeValues | null>(null);
  const values = draft ?? blankIntake(prefs.height);
  const [step, setStep] = useState<IntakeStep>(1);
  const [reached, setReached] = useState<IntakeStep>(1);
  const [back, setBack] = useState(false);
  const [errors, setErrors] = useState<IntakeErrors>({});
  const [direction, setDirection] = useState<1 | -1>(1);
  const [open, setOpen] = useState(false);
  const [say, setSay] = useState('');
  const [alert, setAlert] = useState('');
  const [foodSheet, setFoodSheet] = useState(false);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const paneRef = useRef<ComponentRef<typeof View>>(null);
  const addFoodRef = useRef<HTMLButtonElement | null>(null);
  const targets = useRef<Partial<Record<IntakeFieldId, Focusable | null>>>({});
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Today is read in the browser only: the static prerender refuses a clock read during render (ADR-0028 W4).
  const today = useMemo(() => (mounted ? new Date() : null), [mounted]);
  const calc = today === null ? null : buildIntakeCalc(values, prefs, config.data, today);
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
  useEffect(
    () => () => {
      if (focusTimer.current !== null) clearTimeout(focusTimer.current);
    },
    [],
  );

  const edit = (patch: Partial<IntakeValues>, cleared: readonly IntakeFieldId[] = []) => {
    setDraft((was) => ({ ...(was ?? blankIntake(prefs.height)), ...patch }));
    if (cleared.some((id) => errors[id] !== undefined)) {
      setErrors((was) => {
        const left = Object.entries(was).filter(([id]) => !cleared.some((c) => c === id));
        return Object.fromEntries(left);
      });
    }
  };

  const preferred = values.dietary.filter((r) => r.type === 'PREFERRED');
  const toggleFood = (food: Food) => {
    const code = `preferred:${food.id}`;
    edit({
      dietary: values.dietary.some((r) => r.code === code)
        ? values.dietary.filter((r) => r.code !== code)
        : [...values.dietary, { type: 'PREFERRED', code, note: food.name }],
    });
  };

  const goTo = (next: IntakeStep, opts: { force?: boolean; keepBack?: boolean } = {}) => {
    if (next > reached && opts.force !== true) return;
    setDirection(next >= step ? 1 : -1);
    setStep(next);
    setReached((r) => (next > r ? next : r));
    setErrors({});
    if (opts.keepBack !== true) setBack(false);
    setSay(`Step ${next} of 5, ${intakeStepName(next)}`);
    scrollRef.current?.scrollTo({ y: 0, animated: !reduced });
    if (focusTimer.current !== null) clearTimeout(focusTimer.current);
    // The pane takes focus without moving the page, which has scrolled to its top (7.2).
    focusTimer.current = setTimeout(
      () => {
        const pane: unknown = paneRef.current;
        if (pane instanceof HTMLElement) pane.focus({ preventScroll: true });
      },
      reduced ? 0 : FOCUS_MS,
    );
  };

  const next = () => {
    const found = validateIntakeStep(step, values, prefs, defaultCountry);
    const ids = Object.keys(found).filter((k): k is IntakeFieldId => k in found);
    if (ids.length > 0) {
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
  };

  return {
    mounted,
    reduced,
    desktop,
    loading,
    failed,
    retry: () => {
      if (me.isError) void me.refetch();
      if (config.isError) void config.refetch();
    },
    prefs,
    values,
    edit,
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
    next,
    goBack: () => goTo(STEP_BEFORE[step]),
    goTo: (n: IntakeStep) => goTo(n),
    /** Edit from the review: that step, with "Back to review" and no Back (5.12). */
    editStep: (n: IntakeStep) => {
      goTo(n, { keepBack: true });
      setBack(true);
    },
    close: () => router.push('/clients'),
  };
};

export type IntakeModel = ReturnType<typeof useIntakeScreen>;

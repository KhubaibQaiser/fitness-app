'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ApiError,
  uuid,
  type ClientDetail,
  type PlanCheck,
  type PlanItem,
  type PlanSummary,
} from '@gymos/contracts';
import { downloadBlob } from '@gymos/platform';
import { useReducedMotion } from '@gymos/ui';
import {
  pickPreferredPlanId,
  useClientDetail,
  useDownloadLivePlanPdf,
  useGeneratePlan,
  usePlan,
  usePlanDiff,
  usePlanDrift,
} from '../../api';
import { useAppRouter } from '../shell/use-app-router';
import { isRefusal } from '../task-form/task-form-unanswered';
import type { PlanMenuPlace } from './components/plan-deck-menu/plan-deck-menu';
import { withoutDrops } from './plan-deck-changes';
import { draftSaveFailure, PLAN_MOVED, planMenuRows, type PlanMenuRow } from './plan-deck-draft';
import { drawnPlan } from './plan-deck-drawn';
import { planFailedSaves } from './plan-deck-failed-saves';
import { holdPlan } from './plan-deck-options';
import { planReview } from './plan-deck-review';
import {
  blockedAllergens,
  escapeGoesBack,
  generateHolds,
  isNetworkError,
  pdfName,
  planDeckState,
  planDeckView,
  planSafety,
  READ_FAILURE_LINE,
  refusedRow,
  type PlanDeckAdd,
  type PlanDeckMeal,
} from './plan-deck-view';
import { usePlanDeckDraft } from './use-plan-deck-draft';
import { usePlanDeckEdit } from './use-plan-deck-edit';
import { usePlanDeckLeave } from './use-plan-deck-leave';
import { usePlanDeckMealCount } from './use-plan-deck-meal-count';
import { usePlanDeckNewDraft } from './use-plan-deck-new-draft';
import { usePlanDeckNewMeals } from './use-plan-deck-new-meals';
import { usePlanDeckNotPublished } from './use-plan-deck-not-published';
import { usePlanDeckOptions } from './use-plan-deck-options';
import { usePlanDeckPublish } from './use-plan-deck-publish';
import { usePlanDeckReason } from './use-plan-deck-reason';
import { usePlanDeckResults } from './use-plan-deck-results';
import { usePlanDeckSave } from './use-plan-deck-save';
import { usePlanDeckShown } from './use-plan-deck-shown';
import { usePlanDeckSnacks } from './use-plan-deck-snacks';
import { usePlanDeckStamp } from './use-plan-deck-stamp';
import { usePlanDeckVersion } from './use-plan-deck-version';

/** The strip takes the stuck look past this scroll (4: 56 rests, 57 pins). */
const PIN_AT = 56;
/** The generating stage line's words, one every 900 ms (7.8); the last holds until the server answers. */
export const PLAN_STAGES = ['Checking restrictions', 'Fitting portions', 'Naming meals'] as const;
const STAGE_MS = 900;
const DRAFT_READY = 'The draft is ready to review.';
const PDF_FAILED = "Couldn't prepare the PDF. Try again.";

const NO_MEALS: readonly PlanDeckMeal[] = [];
const NO_ITEMS: readonly PlanItem[] = [];
const NO_PLANS: readonly PlanSummary[] = [];

/** Another overlay (a sheet, the command palette) is open: its own Escape wins. */
const overlayOpen = (): boolean =>
  document.querySelector(
    ':is([role=dialog][aria-modal],[role=alertdialog][aria-modal],[role=menu]):not([aria-hidden=true])',
  ) !== null;

/**
 * The Plan screen's model (docs/revamp/design/plan/design.md 4 to 9), read only: the client, the preferred version
 * and its drift; generating a first draft (name, safety gate, stage line); the pinned strip; the option sheet;
 * the PDF; Escape and what the live region says.
 */
export const usePlanDeck = (clientId: string) => {
  const router = useAppRouter();
  const reduced = useReducedMotion();
  const detail = useClientDetail(clientId);
  const [sent, setSent] = useState<string | null>(null);
  const plans = detail.data?.plans ?? [];
  const planId =
    plans.find((p) => p.id === sent && p.status === 'PUBLISHED')?.id ?? pickPreferredPlanId(plans);
  const plan = usePlan(planId);
  const drift = usePlanDrift(planId);
  // A draft's changes from the live version, marked in its rows (5.5; direction A, O401).
  const diff = usePlanDiff(plan.data?.plan.status === 'DRAFT' ? planId : null);
  const went = usePlanDeckResults(clientId);
  const saves = planFailedSaves(clientId);
  const generate = useGeneratePlan(clientId, saves.draft);
  const livePlanId = plans.find((p) => p.status === 'PUBLISHED')?.id ?? null;
  const pdf = useDownloadLivePlanPdf(clientId, livePlanId ?? '', saves.pdf);
  const isShown = usePlanDeckShown();

  const [name, setName] = useState('');
  const gate = usePlanDeckReason();
  const [stage, setStage] = useState(0);
  const [stuck, setStuck] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [making, setMaking] = useState<(PlanDeckAdd & { planId: string | null }) | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreAt, setMoreAt] = useState<PlanMenuPlace>({ top: 0, end: 0 });
  // Each meal's chosen option and the side the last switch came from (17.6, 17.11): kept while the page is open.
  const [chosen, setChosen] = useState<
    Readonly<Record<string, { key: string; slide: 'r' | 'l' | null }>>
  >({});
  // A counter keys the live region, so the same words said twice are announced twice.
  const [said, setSaid] = useState({ text: '', n: 0 });
  const setSay = (text: string) => setSaid((p) => ({ text, n: p.n + 1 }));
  const [pdfFailed, setPdfFailed] = useState<'here' | 'away' | null>(null);
  const scroller = useRef<HTMLElement | null>(null);
  const reviewRef = useRef<HTMLButtonElement | null>(null);
  // The reason the coach gave at the safety gate: Try again after a failure sends it again, so the gate stays passed.
  const override = useRef<string | undefined>(undefined);
  // The key of the generate the coach asked for: its retries reuse it, so the server replays a draft it already made
  // (a lost answer) instead of making a second version. A new name or reason is a new request with a new key.
  const attempt = useRef<{ key: string; title: string; reason: string | undefined } | null>(null);

  const refetching = detail.isFetching || plan.isFetching || drift.isFetching || diff.isFetching;
  const holding = generateHolds({
    pending: generate.isPending,
    succeeded: generate.isSuccess,
    refetching,
  });
  const newDraft = usePlanDeckNewDraft({
    clientId,
    failedSave: saves.draft,
    refetching,
    plan: plan.data,
    drift: drift.data,
    say: setSay,
    moved: () => {
      edit.notify(PLAN_MOVED);
      retry();
    },
    started: () => {
      setSent(null);
      setChosen({});
      gate.clear();
    },
    ended: () => gate.clear(),
  });

  const [held, setHeld] = useState<Extract<
    ReturnType<typeof planDeckState>,
    { kind: 'plan' }
  > | null>(null);
  const [redrawn, setRedrawn] = useState(true);
  const startAgain = () => {
    edit.clear();
    edit.notify('');
    adding.replaced();
    setChosen({});
  };
  const newMeals = usePlanDeckNewMeals({
    clientId,
    read: plan.data ?? null,
    drawn: held?.plan ?? null,
    notify: (text) => edit.notify(text),
    reload: () => retry(),
    replaced: () => {
      startAgain();
      gate.clear();
      setRedrawn(false);
    },
  });

  const next = planDeckState({
    detail,
    planId,
    plan,
    drift,
    diff,
    generating: holding || newMeals.busy || newDraft.busy,
    generateError: generate.error,
  });
  const stamp = usePlanDeckStamp<{ state: NonNullable<typeof held>; detail: ClientDetail }>({
    refetching: detail.isFetching || plan.isFetching || drift.isFetching,
    placed: () => {
      const at = document.activeElement;
      if (at !== document.body && at?.closest('.pl-a') == null) return;
      scroller.current?.querySelector('h1')?.focus({ preventScroll: true });
    },
  });
  const askedBy = newMeals.gate ?? newDraft.gate;
  const state =
    askedBy === null
      ? (stamp.page?.state ??
        holdPlan(held, next, { planId, checking: drift.isFetching || diff.isFetching }))
      : { kind: 'gate' as const, line: askedBy };
  const stale = stamp.page === null && next.kind === 'error' && state.kind === 'plan';
  const client = stamp.page?.detail ?? detail.data;
  const shownNow = state.kind === 'plan' ? state : null;
  const outdated = shownNow !== null && shownNow.plan !== plan.data;
  useEffect(() => {
    if (shownNow !== null) setHeld(shownNow);
  }, [shownNow?.plan, shownNow?.drift, shownNow?.diff]);
  useEffect(() => {
    if (redrawn || shownNow === null || outdated) return;
    setRedrawn(true);
    setSay(DRAFT_READY);
  }, [redrawn, shownNow, outdated]);

  const isDraft = plan.data?.plan.status === 'DRAFT';
  const status = shownNow?.plan.plan.status;
  const isEditable = status === 'DRAFT' || status === 'NEEDS_REVIEW';
  const [lostChanges, setLostChanges] = useState(0);
  const save = usePlanDeckSave({
    clientId,
    saved:
      shownNow === null || outdated || !isEditable
        ? null
        : { ...shownNow.plan, drift: shownNow.drift },
    readAt: plan.dataUpdatedAt,
    reload: async () => {
      void detail.refetch();
      const [read] = await Promise.all([
        plan.refetch(),
        drift.refetch(),
        ...(isDraft ? [diff.refetch()] : []),
      ]);
      return read.isSuccess ? read.data : null;
    },
    settle: () =>
      Promise.all([
        drift.refetch({ cancelRefetch: false }),
        ...(isDraft ? [diff.refetch({ cancelRefetch: false })] : []),
      ]),
    say: setSay,
    notify: (text) => edit.notify(text),
    onLost: (lost) => setLostChanges(lost),
    onShowFood: () => showRefused(),
  });
  const { count } = save;
  useEffect(() => {
    if (count > 0) newDraft.forget();
  }, [count]);
  const lastKind = useRef(state.kind);
  useEffect(() => {
    const was = lastKind.current;
    lastKind.current = state.kind;
    if (state.kind !== 'plan' || (was !== 'gate' && was !== 'generating')) return;
    if (document.activeElement !== document.body) return;
    scroller.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [state.kind]);
  useEffect(() => {
    if (newDraft.gate === null) return;
    setSay(newDraft.gate);
    scroller.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [newDraft.gate]);
  const waiting =
    state.kind !== 'plan' || save.page === null || save.saved?.plan.id !== state.plan.plan.id
      ? null
      : { base: save.saved, page: save.page };
  const view =
    state.kind === 'plan' && client !== undefined
      ? planDeckView({
          detail: client,
          plan:
            waiting === null
              ? state.plan
              : { ...state.plan, items: waiting.base.items, meals: waiting.base.meals },
          drift: state.drift,
          drawn:
            waiting === null
              ? null
              : drawnPlan({
                  list: save.list,
                  checked: save.checked,
                  base: waiting.base.items,
                  page: waiting.page,
                }),
          refused:
            save.failure?.kind === 'refused' && save.failure.at !== null
              ? {
                  id: save.failure.at.id,
                  allergen: save.failure.allergen,
                  title: save.failure.title,
                  isFromSave: save.isFromSave,
                }
              : null,
          diff:
            state.diff === null
              ? null
              : { ...state.diff, entries: withoutDrops(state.diff.entries, save.list) },
          went,
        })
      : null;

  const version = usePlanDeckVersion(clientId, view?.versions ?? null);

  const leaving = usePlanDeckLeave(save);
  const go = (href: string) => leaving.leave(() => router.push(href));
  const back = () => go(`/clients/${clientId}/meal-plan`);

  // Once the new draft has been read again, the finished request is let go, so a later background refetch never
  // brings the generating look back.
  useEffect(() => {
    const arrived = generate.isSuccess || (generate.error !== null && state.kind === 'plan');
    if (!arrived || holding) return;
    generate.reset();
    // That request is done: the next generate is a new one.
    attempt.current = null;
    override.current = undefined;
    setName('');
    gate.clear();
    if (planId === null)
      // The server answered with a draft that the client's plans do not list: the screen falls back to "No plan"
      // with Generate, and the mismatch is logged rather than held forever.
      console.error('[plan.generate] answered, but the client lists no plan', { clientId });
    else setSay(DRAFT_READY);
  }, [generate, holding, state.kind, planId, clientId]);

  // No failure goes unseen (owner's error rule): a failed read, and a generate failure that is not the server's
  // answer, are logged with what they were for. No names or other personal data.
  const broken = state.kind === 'error' ? state : stale ? next : null;
  const failed = broken?.failure ?? null;
  const failCause = broken?.cause ?? null;
  useEffect(() => {
    if (failed === null) return;
    console.error('[plan.read] failed', { clientId, planId, failure: failed, cause: failCause });
  }, [failed, failCause, clientId, planId]);
  useEffect(() => {
    const e = generate.error;
    if (e === null || e instanceof ApiError) return;
    console.error('[plan.generate] failed before the server answered', {
      clientId,
      network: isNetworkError(e),
      cause: e,
    });
  }, [generate.error, clientId]);

  const awaiting = generate.isPending || newMeals.busy || newDraft.busy;
  // The stage line rolls while the request runs (7.8; O346: it ends when the server answers).
  useEffect(() => {
    if (!awaiting) return;
    setStage(0);
    const last = PLAN_STAGES.length - (newDraft.busy ? 2 : 1);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, last)), STAGE_MS);
    return () => clearInterval(t);
  }, [awaiting]);

  // The pinned strip (4); the scroller is a new node on each state, so this follows the state.
  useEffect(() => {
    const s = scroller.current;
    if (s === null) return;
    const onScroll = () => setStuck(s.scrollTop > PIN_AT);
    onScroll();
    s.addEventListener('scroll', onScroll, { passive: true });
    return () => s.removeEventListener('scroll', onScroll);
  }, [state.kind]);

  // Escape with nothing open goes back to the client (8.2; O346 item 16). The sheet handles its own.
  const onEscape = () => {
    if (count === 0) back();
  };
  const backRef = useRef(onEscape);
  useEffect(() => {
    backRef.current = onEscape;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !escapeGoesBack(e.target, overlayOpen()))
        return;
      e.preventDefault();
      backRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const run = () => {
    // One request at a time: Enter in the name field and a second press do nothing while one is out.
    if (holding) return;
    const title = name.trim();
    const reason = override.current;
    const last = attempt.current;
    const key = last !== null && last.title === title && last.reason === reason ? last.key : uuid();
    attempt.current = { key, title, reason };
    generate.mutate({
      ...(title === '' ? {} : { title }),
      ...(reason === undefined ? {} : { reason }),
      idempotencyKey: key,
    });
  };

  const onOverride = () => {
    const r = gate.take();
    if (r === null) return;
    if (newDraft.gate !== null) {
      newDraft.act(r);
      return;
    }
    if (newMeals.gate !== null) {
      newMeals.act(r);
      return;
    }
    override.current = r;
    run();
  };

  const countNow = useRef(count);
  countNow.current = count;
  const onPdf = async () => {
    if (pdf.isPending || detail.data === undefined || livePlanId === null) return;
    const name = pdfName(detail.data.client.name);
    setPdfFailed(null);
    try {
      await pdf.mutateAsync((file) => downloadBlob(file, name));
    } catch (cause) {
      console.error('[plan.pdf] download failed', { planId: livePlanId, cause });
      const isMoved = draftSaveFailure(cause).kind === 'moved' && countNow.current === 0;
      if (isShown.current && isMoved) {
        setMoreOpen(false);
        edit.notify(PLAN_MOVED);
        retry();
      } else if (isShown.current) setPdfFailed('here');
      else if (isRefusal(cause)) setPdfFailed('away');
    }
  };

  const readAt = useRef(plan.dataUpdatedAt);
  readAt.current = plan.dataUpdatedAt;
  const [asked, setAsked] = useState<number | null>(null);
  const owed = !stale && asked === plan.dataUpdatedAt;
  const retry = () => {
    void detail.refetch();
    if (planId !== null) {
      setAsked(readAt.current);
      void plan.refetch();
      void drift.refetch();
      if (plan.data?.plan.status === 'DRAFT') void diff.refetch();
    }
  };

  const isRefused = failed === 'missing' || failed === 'denied';
  useEffect(() => {
    if (!isRefused || save.isSaving || (count === 0 && !save.isUnread)) return;
    setLostChanges(count);
    save.forget();
  }, [isRefused, save.isSaving, save.isUnread, count]);
  const isPlanGone =
    save.planId !== null &&
    !save.isSaving &&
    !save.isReading &&
    ['plan', 'none', 'nogoal'].includes(state.kind) &&
    !(isEditable && shownNow?.plan.plan.id === save.planId);
  useEffect(() => {
    if (!isPlanGone) return;
    save.forget();
    edit.notify(PLAN_MOVED);
  }, [isPlanGone, state.kind]);
  useEffect(() => {
    if (state.kind === 'plan') setLostChanges(0);
  }, [state.kind, plan.dataUpdatedAt]);

  const shownPlan = state.kind === 'plan' ? state.plan.plan : null;
  const draft = usePlanDeckDraft({
    clientId,
    plan: shownPlan,
    plans: detail.data?.plans ?? [],
    refetching: detail.isFetching,
    unsaved: count,
    discarded: save.forget,
    say: setSay,
    reload: retry,
  });

  const notPublished = usePlanDeckNotPublished({
    shownId: shownPlan?.id ?? null,
    plans: detail.data?.plans ?? NO_PLANS,
    say: setSay,
  });

  const chosenOf = (meal: PlanDeckMeal): string => {
    const c = chosen[meal.key]?.key;
    // A for every meal on arrival (O416, open point 45); a key the plan no longer holds falls back to A too.
    return c !== undefined && meal.options.some((o) => o.key === c)
      ? c
      : (meal.options[0]?.key ?? '');
  };

  const fresh = making !== null && making.key === sheet ? making : null;
  const saved = view?.meals.flatMap((m) => m.options).find((o) => o.key === sheet)?.sheet ?? null;
  const shown =
    fresh === null ? saved : saved === null ? fresh.sheet : { ...saved, hint: fresh.sheet.hint };

  const [showing, setShowing] = useState<string | null>(null);
  const openSheet = (key: string, food: string | null = null) => {
    setShowing(food);
    setSheet(key);
    setSheetOpen(true);
  };
  const pickOption = (mealKey: string, key: string) =>
    setChosen((c) => ({ ...c, [mealKey]: { key, slide: null } }));
  const showRefused = () => {
    const refused = view?.refused ?? null;
    if (refused === null) return;
    setMaking(null);
    pickOption(refused.key.split('.')[0] ?? '', refused.key);
    openSheet(refused.key, refused.id);
  };
  const mealCount = usePlanDeckMealCount(shownNow?.plan ?? null);
  const edit = usePlanDeckEdit({
    clientId,
    planId,
    save,
    optionKey: shown === null ? null : sheet,
    sheet: shown,
    meal: view?.meals.find((m) => m.key === sheet?.split('.')[0]) ?? null,
    checking: drift.isFetching,
    say: setSay,
    stale: fresh !== null && making?.planId !== planId,
    outdated,
    isHeld: mealCount.change !== null,
    refusedLine: (food) =>
      refusedRow(
        food,
        blockedAllergens(
          shownNow?.drift.allergens.checkedAgainst ?? [],
          client?.dietaryProfile?.restrictions ?? [],
        ),
      ),
    reload: retry,
    reopen: (key) => {
      if (!overlayOpen()) openSheet(key);
    },
    back: (key) => openSheet(key),
    edited: () => adding.edited(),
    added: (key) => pickOption(key.split('.')[0] ?? '', key),
    leave: () => setSheetOpen(false),
  });
  const adding = usePlanDeckOptions({
    clientId,
    planId,
    meals: view?.meals ?? NO_MEALS,
    items: shownNow?.plan.items ?? NO_ITEMS,
    save,
    outdated,
    page: scroller,
    covered: overlayOpen,
    say: setSay,
    notify: edit.notify,
    refetch: retry,
    choose: pickOption,
    bump: edit.bumpAt,
    build: (add) => {
      setMaking({ ...add, planId });
      openSheet(add.key);
    },
    leave: () => setSheetOpen(false),
  });
  const snacks = usePlanDeckSnacks({
    clientId,
    plan: shownNow?.plan ?? null,
    mealCount,
    save,
    outdated,
    isBuilding: adding.isBuilding || edit.isPlanning,
    page: scroller,
    covered: overlayOpen,
    say: setSay,
    notify: edit.notify,
    refetch: retry,
    replaced: startAgain,
  });
  const publish = usePlanDeckPublish({
    clientId,
    planId,
    plan: state.kind === 'plan' ? state.plan : null,
    review:
      state.kind === 'plan' && client !== undefined
        ? planReview({
            detail: client,
            plan: state.plan,
            drift: state.drift,
            diff: state.diff,
          })
        : null,
    plans: detail.data?.plans ?? NO_PLANS,
    reading: detail.isFetching || plan.isFetching,
    checking:
      plan.isFetching || drift.isFetching || diff.isFetching || owed || count > 0 || save.isReading,
    stale,
    say: setSay,
    notify: edit.notify,
    reload: retry,
    sending: (id) => {
      notPublished.forget();
      setSent(id);
    },
    refused: notPublished.refused,
    landed: (isHere) => {
      edit.clear();
      if (isHere && state.kind === 'plan' && client !== undefined)
        stamp.hold({ state, detail: client });
    },
  });
  const sheetShown = sheetOpen && shown !== null;
  const pageNotice =
    edit.notice === '' && pdfFailed !== null && !moreOpen ? PDF_FAILED : edit.notice;
  const notice = pageNotice === '' || sheetShown ? null : pageNotice;
  useEffect(() => {
    if (notice !== null) scroller.current?.scrollTo({ top: 0 });
  }, [notice]);

  const keepMeals = () => {
    newMeals.keep();
    if (newMeals.gate === null) return;
    gate.clear();
  };

  const leave = () => {
    setSent(null);
    notPublished.forget();
    setChosen({});
    setSheetOpen(false);
    version.close();
    setMoreOpen(false);
    setPdfFailed((f) => (f === 'away' ? f : null));
    stamp.drop();
    edit.closed();
    adding.hide();
    snacks.hide();
    publish.hide();
    draft.discard.keep();
    save.hide();
    leaving.keep();
    keepMeals();
    gate.clear();
    newDraft.hide();
    edit.leaveReason();
  };
  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });
  useLayoutEffect(() => () => leaveRef.current(), []);

  const wasStale = useRef(false);
  useEffect(() => {
    const read = wasStale.current && !stale;
    wasStale.current = stale;
    if (!read || document.activeElement !== document.body) return;
    const to = publish.open
      ? document.querySelector<HTMLElement>('.gd-pls [data-focus="keep"]')
      : scroller.current?.querySelector('h1');
    to?.focus({ preventScroll: true });
  }, [stale, publish.open]);

  const shownId = shownPlan?.id ?? null;
  const focusedFor = useRef<string | null>(null);
  useEffect(() => {
    if (shownId === null) return;
    const moved = focusedFor.current !== null && focusedFor.current !== shownId;
    if (moved && publish.open) return;
    focusedFor.current = shownId;
    if (!moved || document.activeElement !== document.body) return;
    scroller.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [shownId, publish.open]);

  const canSkipSave = count === 0 && !save.isUnread && !save.isSaving && !save.isReading;
  const afterSave = async (run: (saved: Pick<PlanCheck, 'plan' | 'items'> | null) => void) => {
    if (canSkipSave) {
      run(null);
      return;
    }
    const saved = await save.first();
    if (saved !== null) run(saved);
  };

  return {
    state,
    stale,
    view:
      view === null || notPublished.line === null
        ? view
        : {
            ...view,
            line: {
              warn: view.line?.warn ?? false,
              text:
                view.line === null ? notPublished.line : `${view.line.text} ${notPublished.line}`,
            },
          },
    name: detail.data?.client.name ?? null,
    // Hidden while loading and on error (5.2).
    safety:
      detail.data === undefined || state.kind === 'loading' || state.kind === 'error'
        ? null
        : planSafety(detail.data),
    arrival: `${state.kind}:${planId ?? ''}`,
    reduced,
    stuck,
    say: said,
    pdfError: pdfFailed !== null ? PDF_FAILED : null,
    stage,
    busy: state.kind === 'loading' || state.kind === 'generating',
    planName: { value: name, set: setName },
    gate: {
      value: gate.value,
      error: gate.error,
      ref: gate.fieldRef,
      set: gate.set,
    },
    options: {
      chosen: chosenOf,
      slide: (mealKey: string) => chosen[mealKey]?.slide ?? null,
      choose: (meal: PlanDeckMeal, key: string) => {
        const from = meal.options.findIndex((o) => o.key === chosenOf(meal));
        const to = meal.options.findIndex((o) => o.key === key);
        if (to < 0 || to === from) return;
        setChosen((c) => ({ ...c, [meal.key]: { key, slide: to > from ? 'r' : 'l' } }));
        setSay(`${meal.name}, option ${meal.options[to]?.letter ?? ''}`);
      },
    },
    sheet: {
      shown,
      fresh: fresh !== null,
      open: sheetShown,
      food: showing,
      show: (key: string) => {
        setMaking(null);
        openSheet(key);
      },
      remove: () => {
        if (sheet === null || edit.waits) return;
        if (edit.canRemoveOption) adding.remove.show(sheet);
        else edit.explain();
      },
      close: () => {
        setSheetOpen(false);
        edit.closed();
      },
    },
    edit,
    version,
    adding,
    snacks,
    planLine: isEditable ? (snacks.line ?? newDraft.line) : null,
    publish,
    stamped: stamp.page !== null,
    notice,
    onSay: setSay,
    more: {
      open: moreOpen,
      at: moreAt,
      rows: planMenuRows(shownPlan?.status ?? null, livePlanId !== null),
      show: (at: PlanMenuPlace) => {
        setMoreAt(at);
        setMoreOpen(true);
      },
      close: () => {
        setMoreOpen(false);
        setPdfFailed(null);
      },
      onRow: (id: PlanMenuRow['id']) => {
        if (id === 'pdf') {
          void onPdf();
          return;
        }
        setMoreOpen(false);
        if (id === 'newdraft') {
          edit.notify('');
          snacks.hide();
          snacks.newStart();
          if (shownPlan !== null) newDraft.start(shownPlan.id, shownPlan.version);
        } else if (id === 'rename') draft.rename.show();
        else if (id === 'discard') draft.discard.show();
        else if (state.kind === 'plan') {
          const { plan: page } = state;
          void afterSave((saved) => newMeals.show({ ...page, ...(saved ?? {}) }));
        }
      },
    },
    draft,
    newDraft: {
      gate: newDraft.gate,
      failure: newDraft.failure,
      keep: () => {
        newDraft.keep();
        gate.clear();
        scroller.current?.querySelector<HTMLElement>('[aria-label="More actions"]')?.focus();
      },
    },
    meals: {
      ...newMeals,
      error: stale && newMeals.waits ? READ_FAILURE_LINE.again : '',
      keep: keepMeals,
      act: () => newMeals.act(),
    },
    save,
    bar: save.barWith(view?.refused?.line ?? null),
    leaving,
    lostChanges,
    review:
      publish.review === null
        ? null
        : {
            label: count > 0 ? 'Save and review' : publish.review.label,
            isHeld: save.isSaving || save.isReading || snacks.isHeld,
            onPress: () => {
              if (!save.isSaving && !save.isReading && !snacks.isHeld) void afterSave(publish.show);
            },
          },
    refs: { scroller, review: reviewRef },
    onBack: back,
    onGenerate: () => run(),
    onOverride,
    onRetryGenerate: () => {
      generate.reset();
      run();
    },
    generatePending: holding,
    pdfBusy: pdf.isPending,
    retry,
    go,
    hrefs: {
      goal: `/clients/${clientId}/goal/new`,
      diet: `/clients/${clientId}/dietary`,
    },
  };
};

export type PlanDeckModel = ReturnType<typeof usePlanDeck>;

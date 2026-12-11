'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'solito/navigation';
import { downloadBlob } from '@gymos/platform';
import { useGlassDeckMode, useReducedMotion } from '@gymos/ui';
import {
  pickPreferredPlanId,
  useClientDetail,
  useDownloadDietPlanPdf,
  useGeneratePlan,
  usePlan,
  usePlanDrift,
} from '../../api';
import { escapeGoesBack, pdfName, planDeckState, planDeckView, planSafety } from './plan-deck-view';

/** The strip takes the stuck look past this scroll (4: 56 rests, 57 pins). */
const PIN_AT = 56;
/** The generating stage line's words, one every 900 ms (7.8); the last holds until the server answers. */
export const PLAN_STAGES = ['Checking restrictions', 'Fitting portions', 'Naming meals'] as const;
const STAGE_MS = 900;
const REASON_MIN = 5;
const REASON_SHORT = 'Give a reason of at least 5 characters, so the audit log is useful.';
const PDF_FAILED = "Couldn't prepare the PDF. Try again.";

/** Another overlay (a sheet, the command palette) is open: its own Escape wins. */
const overlayOpen = (): boolean =>
  document.querySelector('[role=dialog][aria-modal]:not([aria-hidden=true])') !== null;

/**
 * The Plan screen's model (docs/revamp/design/plan/design.md 4 to 9), read only: the client, the preferred version
 * and its drift; generating a first draft (name, safety gate, stage line); the pinned strip; the option sheet;
 * the PDF; Escape and what the live region says.
 */
export const usePlanDeck = (clientId: string) => {
  const router = useRouter();
  const reduced = useReducedMotion();
  const theme = useGlassDeckMode();
  const detail = useClientDetail(clientId);
  const planId = pickPreferredPlanId(detail.data?.plans ?? []);
  const plan = usePlan(planId);
  const drift = usePlanDrift(planId);
  const generate = useGeneratePlan(clientId);
  const pdf = useDownloadDietPlanPdf(planId ?? '');

  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [stage, setStage] = useState(0);
  const [stuck, setStuck] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // A counter keys the live region, so the same words said twice are announced twice.
  const [said, setSaid] = useState({ text: '', n: 0 });
  const setSay = (text: string) => setSaid((p) => ({ text, n: p.n + 1 }));
  const [pdfFailed, setPdfFailed] = useState(false);
  const scroller = useRef<HTMLElement | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement | null>(null);

  const state = planDeckState({
    detail,
    planId,
    plan,
    drift,
    // Until the client's plans name the new draft, the screen keeps the generating look (no flash of "No plan").
    generating: generate.isPending || (generate.isSuccess && planId === null),
    generateError: generate.error,
  });
  const view =
    state.kind === 'plan' && detail.data !== undefined
      ? planDeckView({ detail: detail.data, plan: state.plan, drift: state.drift })
      : null;

  const back = () => router.push(`/clients/${clientId}/meal-plan`);

  // The stage line rolls while the request runs (7.8; O346: it ends when the server answers).
  useEffect(() => {
    if (!generate.isPending) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, PLAN_STAGES.length - 1)), STAGE_MS);
    return () => clearInterval(t);
  }, [generate.isPending]);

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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !escapeGoesBack(e.target, overlayOpen()))
        return;
      e.preventDefault();
      back();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const run = (override?: string) => {
    const title = name.trim();
    generate.mutate(
      {
        ...(title === '' ? {} : { title }),
        ...(override === undefined ? {} : { reason: override }),
      },
      { onSuccess: () => setSay('The draft is ready to review.') },
    );
  };

  const onOverride = () => {
    const r = reason.trim();
    if (r.length < REASON_MIN) {
      setReasonError(REASON_SHORT);
      reasonRef.current?.focus();
      return;
    }
    setReasonError('');
    run(r);
  };

  const onPdf = () => {
    if (pdf.isPending || detail.data === undefined) return;
    const clientName = detail.data.client.name;
    setPdfFailed(false);
    pdf.mutate(undefined, {
      onSuccess: (blob) => downloadBlob(blob, pdfName(clientName)),
      onError: () => setPdfFailed(true),
    });
  };

  const retry = () => {
    void detail.refetch();
    if (planId !== null) {
      void plan.refetch();
      void drift.refetch();
    }
  };

  const shown = view?.meals.flatMap((m) => m.options).find((o) => o.key === sheet) ?? null;

  return {
    state,
    view,
    name: detail.data?.client.name ?? null,
    // Hidden while loading and on error (5.2).
    safety:
      detail.data === undefined || state.kind === 'loading' || state.kind === 'error'
        ? null
        : planSafety(detail.data),
    arrival: `${state.kind}:${planId ?? ''}`,
    reduced,
    theme,
    stuck,
    say: said,
    pdfError: pdfFailed ? PDF_FAILED : null,
    stage,
    busy: state.kind === 'loading' || state.kind === 'generating',
    planName: { value: name, set: setName },
    gate: {
      value: reason,
      error: reasonError,
      ref: reasonRef,
      set: (v: string) => {
        setReason(v);
        if (reasonError !== '') setReasonError('');
      },
    },
    sheet: {
      shown: shown?.sheet ?? null,
      open: sheetOpen && shown !== null,
      show: (key: string) => {
        setSheet(key);
        setSheetOpen(true);
      },
      close: () => setSheetOpen(false),
    },
    refs: { scroller },
    onBack: back,
    onGenerate: () => run(),
    onOverride,
    onRetryGenerate: () => {
      generate.reset();
      run();
    },
    onPdf,
    pdfBusy: pdf.isPending,
    retry,
    go: (href: string) => router.push(href),
    hrefs: {
      goal: `/clients/${clientId}/goal/new`,
      diet: `/clients/${clientId}/dietary`,
    },
  };
};

export type PlanDeckModel = ReturnType<typeof usePlanDeck>;

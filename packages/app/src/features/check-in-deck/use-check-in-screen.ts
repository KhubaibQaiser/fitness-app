'use client';

import { onlineManager, useIsMutating, useQueryClient } from '@tanstack/react-query';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentRef,
} from 'react';
import { useWindowDimensions, type ScrollView } from 'react-native';
import { useSearchParams } from 'solito/navigation';
import { api, type ApplyResult, type CheckIn, type Verdict } from '@gymos/contracts';
import { useSafeAreaInsets } from '@gymos/platform';
import { todayCalendarDate, useReducedMotion } from '@gymos/ui';
import {
  clientCheckInsQueryOptions,
  qk,
  useApplyAdjustment,
  useCheckIn,
  useClientCheckIns,
  useClientDetail,
  useCompleteCheckIn,
  useDueCheckIns,
  useMe,
  usePublicConfig,
  useUpdateCheckIn,
  useVitals,
} from '../../api';
import { failedSaveOf } from '../../api/failed-save';
import { isAlreadySaved, lostSaveCause, NotSentError } from '../../api/lost-save';
import {
  bodyFatEstimateWords,
  latestWaistOf,
} from '../../components/body-fat-estimate/body-fat-estimate';
import { useInBrowser } from '../../components/use-in-browser';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock-hold';
import { gdPageNoteBox } from '../../glass-deck/gd-page-note-box';
import { useGdContentStart } from '../../glass-deck/use-gd-sidebar-compact';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { useReadsFailed } from '../../lib/use-reads-failed';
import { isSameUnits } from '../../lib/vital-reading';
import { parseStoredVerdict } from '../check-in/stored-verdict';
import { useCheckInDone } from '../check-in/use-check-in-done';
import { useCheckInTarget } from '../check-in/use-check-in-target';
import { needsReason, reasonLine } from '../plan-deck/plan-deck-reason';
import { usePlanDeckReasonSheet } from '../plan-deck/use-plan-deck-reason-sheet';
import { useSayFailedSave } from '../shell/say-failed-save';
import { hasSignedOutHere } from '../shell/session-presence';
import { useAnsweredMutate } from '../shell/use-answered-mutate';
import { useAppRouter } from '../shell/use-app-router';
import { useWebPathname } from '../shell/use-web-pathname';
import { isRefusal } from '../task-form/task-form-unanswered';
import { checkInAddressed } from './check-in-address';
import { checkInConfirmWords } from './check-in-confirm-words';
import {
  checkInAround,
  goalPaceFor,
  newestCompleted,
  publishedPlan,
  weightBefore,
} from './check-in-context';
import {
  adjustmentFailedSave,
  changedValues,
  checkInFailedSave,
  keptCheckIns,
} from './check-in-failed-save';
import {
  checkInEditPayload,
  checkInEditValues,
  checkInPayload,
  checkInWaistCm,
  EMPTY_CHECK_IN_VALUES,
  holdsCheckIn,
  type CheckInBody,
  type CheckInFieldId,
  type CheckInValues,
} from './check-in-fields';
import {
  alreadyCompletedFailure,
  applyFailure,
  isAlreadyCompleted,
  saveFailure,
  settleApply,
  type CheckInFailure,
} from './check-in-outcomes';
import { checkInVerdictView } from './check-in-verdict';
import { useCheckInForm, type CheckInTry } from './use-check-in-form';
import { useScreenTimeouts } from './use-screen-timeouts';

export type CheckInMode = 'loading' | 'failed' | 'form' | 'done' | 'edit';

type Focusable = { focus: (options?: FocusOptions) => void };

/** The check draws, then the verdict replaces the form this long after the answer (design 7.4, 7.5). */
const AFTER_ANSWER_MS = 520;

const subscribeOnline = (cb: () => void) => onlineManager.subscribe(cb);
const isOnline = () => onlineManager.isOnline();
const onServer = () => true;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The check-in screen's model (docs/revamp/design/check-in/design.md): the load, which mode is on screen (the
 * form, the finished check-in, Edit inputs), the client's context, the verdict in words, and every action: get
 * verdict, save and re-run, Apply, earlier and later, leaving (asking first with unsaved input), and the words
 * the live and alert regions say. Every figure is the server's; see `check-in-verdict.ts`.
 */
export const useCheckInScreen = ({
  clientId,
  checkInId,
}: {
  clientId: string;
  checkInId: string | null;
}) => {
  const router = useAppRouter();
  const later = useScreenTimeouts();
  const queryClient = useQueryClient();
  const raise = useSayFailedSave();
  const leave = useCheckInDone(clientId);
  const params = useSearchParams<{ from: string; next: string }>();
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const insets = useSafeAreaInsets();
  const contentStart = useGdContentStart();
  const reduced = useReducedMotion();
  const offline = !useSyncExternalStore(subscribeOnline, isOnline, onServer);
  const mounted = useInBrowser();

  const me = useMe();
  const config = usePublicConfig();
  const detail = useClientDetail(clientId);
  const list = useClientCheckIns(clientId);
  const vitals = useVitals(clientId);
  const due = useDueCheckIns();
  const [savedId, setSavedId] = useState(checkInId);
  // The check-in on screen right now, for answers that arrive after a move (an Apply, item 3).
  const shownRef = useRef(checkInId);
  const setShown = (id: string) => {
    shownRef.current = id;
    setSavedId(id);
  };
  const saved = useCheckIn(savedId);
  const place =
    savedId === null
      ? `/clients/${clientId}/check-in`
      : `/clients/${clientId}/check-ins/${savedId}`;
  const keptAt = me.data === undefined ? undefined : { coachId: me.data.userId, place };
  const complete = useAnsweredMutate(
    useCompleteCheckIn(clientId, checkInFailedSave(place), keptCheckIns.saved),
  );
  const update = useAnsweredMutate(
    useUpdateCheckIn(clientId, checkInFailedSave(place), keptCheckIns.saved),
  );
  const apply = useAnsweredMutate(useApplyAdjustment(clientId, adjustmentFailedSave(place)));
  const prefs = unitPrefsFrom(me.data, config.data);
  const units = { weight: prefs.weight, length: prefs.length };
  const form = useCheckInForm(units, reduced);
  const target = useCheckInTarget(clientId, savedId === null && form.dirty);

  const [editing, setEditing] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [open, setOpen] = useState(false);
  const [say, setSay] = useState('');
  const [alert, setAlert] = useState('');
  const [sheet, setSheet] = useState<{ go: () => void } | null>(null);
  // The answers just sent, for "What was entered" (the API returns only the weight on a later visit, rule 3).
  const [sent, setSent] = useState<CheckInValues | null>(null);
  const [applied, setApplied] = useState<ApplyResult | null>(null);
  const [applyPhase, setApplyPhase] = useState<'idle' | 'waiting' | 'success'>('idle');
  const [applyError, setApplyError] = useState<string | null>(null);
  const applyReason = useRef<string | undefined>(undefined);
  const reasonSheet = usePlanDeckReasonSheet<string>((id, reason) => {
    sendApply(id, reason);
  });
  const forgetReason = () => {
    applyReason.current = undefined;
    reasonSheet.close();
  };
  const [isAsked, setIsAsked] = useState(false);
  const [question, setQuestion] = useState<{
    words: ReturnType<typeof checkInConfirmWords>;
    mode: CheckInMode;
    checkInId: string | null;
  } | null>(null);
  const [visit, setVisit] = useState(0);
  const visitRef = useRef(0);
  const addressed = checkInAddressed(useWebPathname('useCheckInScreen'), clientId);
  const begin = (id: string | null) => {
    shownRef.current = id;
    setSavedId(id);
    complete.drop();
    update.drop();
    apply.drop();
    form.reset(EMPTY_CHECK_IN_VALUES);
    setSent(null);
    setApplied(null);
    setApplyPhase('idle');
    setApplyError(null);
    forgetReason();
    setEditing(false);
    setDirection(1);
    setOpen(false);
    setSheet(null);
    setIsAsked(false);
    setSay('');
    setAlert('');
    visitRef.current += 1;
    setVisit(visitRef.current);
  };
  useLayoutEffect(() => {
    if (addressed !== undefined && addressed !== shownRef.current) begin(addressed);
  }, [addressed]);
  const titleRef = useRef<{ focus: () => void } | null>(null);
  const primaryRef = useRef<Focusable | null>(null);
  const headRef = useRef<{ focus: () => void } | null>(null);
  const againRef = useRef<Focusable | null>(null);
  const isRetrying = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const keepRef = useRef<Focusable | null>(null);
  const checkAgainRef = useRef<Focusable | null>(null);
  const confirmRef = useRef<Focusable | null>(null);
  const saveBox = useRef<HTMLElement | null>(null);
  // GdButton keeps its element to itself: the box around it finds the button to focus.
  const boxFocus = (target: { current: Focusable | null }) => (el: HTMLElement | null) => {
    target.current =
      el === null
        ? null
        : { focus: (o) => el.querySelector<HTMLElement>('[role=button]')?.focus(o) };
  };

  const row: CheckIn | undefined = saved.data;
  const stored = useMemo(
    () => (row === undefined ? undefined : parseStoredVerdict(row.engineOutput)),
    [row],
  );
  useEffect(() => {
    if (stored?.ok !== false) return;
    console.error('[checkIn.screen] verdict does not match the Verdict contract', {
      operation: 'checkIn.screen.verdict',
      checkInId: savedId,
      issues: stored.issues,
    });
  }, [savedId, stored]);

  const loading =
    me.isPending ||
    config.isPending ||
    detail.isPending ||
    list.isPending ||
    (savedId !== null && saved.isPending);
  const readsFailed = useReadsFailed(me, config, detail, list, saved);
  const failed = !loading && (readsFailed || stored?.ok === false);
  const mode: CheckInMode = loading
    ? 'loading'
    : failed
      ? 'failed'
      : savedId === null
        ? 'form'
        : editing
          ? 'edit'
          : 'done';

  const isConfirming = isAsked && question?.mode === mode && question.checkInId === savedId;
  useEffect(() => {
    if (!isConfirming) setIsAsked(false);
  }, [isConfirming]);
  useEffect(
    () => () => {
      setIsAsked(false);
      reasonSheet.close();
    },
    [],
  );

  useEffect(() => {
    if (mode === 'loading' || !isRetrying.current) return;
    isRetrying.current = false;
    if (document.activeElement !== document.body) return;
    (mode === 'failed' ? againRef : headRef).current?.focus();
  }, [mode]);

  const typedBefore = keptCheckIns.read(keptAt);
  const isStillOut =
    useIsMutating({
      predicate: (mutation) =>
        typedBefore !== undefined && mutation.state.variables === typedBefore.sending,
    }) > 0;
  const canRestore =
    typedBefore !== undefined && !isStillOut && isSameUnits(typedBefore.units, units);
  const restoredVisit = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (mode !== 'form' || list.isFetching || me.data === undefined) return;
    if (restoredVisit.current === visit || isStillOut) return;
    restoredVisit.current = visit;
    if (form.dirty || !canRestore) return;
    if (typedBefore.newestBefore !== newestCompleted(target.items)?.id) return;
    form.restore(typedBefore.values);
    form.lastTry.current = typedBefore.lastTry;
  }, [mode, visit, me.data?.userId, list.isFetching, isStillOut]);

  const around = checkInAround(target.items, row ?? null);
  const plan = publishedPlan(detail.data);
  const goal = detail.data?.goal ?? null;
  const bodyFat =
    !mounted || detail.data === undefined || vitals.data === undefined
      ? null
      : bodyFatEstimateWords(
          detail.data.client,
          checkInWaistCm(form.values.waist, units),
          latestWaistOf(vitals.data.items),
          todayCalendarDate(),
        );
  const name = detail.data?.client.name ?? '';
  const first = name.split(' ')[0] ?? name;
  const verdict: Verdict | null = stored?.ok === true ? stored.verdict : null;
  const verdictContext = { unit: units.weight, goalWeeklyKg: goalPaceFor(goal, row) };
  const view = verdict === null ? null : checkInVerdictView(verdict, plan, verdictContext);
  const fromToday = params?.getAll('from').length === 1 && params.get('from') === 'today';

  // Today's batch (S07 spec, Batch): only ids Today listed as due are kept; any other is dropped and logged.
  const nextIds = (params?.get('next') ?? '')
    .split(',')
    .filter((id) => id !== '' && id !== clientId);
  const dueById = new Map((due.data?.items ?? []).map((d) => [d.clientId, d]));
  const nextUp = fromToday ? nextIds.filter((id) => dueById.has(id)) : [];
  useEffect(() => {
    const dropped = nextIds.filter((id) => !dueById.has(id));
    if (fromToday && due.isSuccess && dropped.length > 0)
      console.warn('[checkIn.batch] dropped next ids that are not due', {
        operation: 'checkIn.batch',
        count: dropped.length,
      });
    // The ids are read from the address; logging once per address is enough.
  }, [params, due.isSuccess]);
  const nextClient = nextUp[0] === undefined ? null : (dueById.get(nextUp[0]) ?? null);

  // The phone dock is away and a press asks first while a form holds input (5.22, 5.23).
  const formOpen = mode === 'form' || mode === 'edit' || (mode === 'loading' && savedId === null);
  const dirty = (mode === 'form' || mode === 'edit') && form.dirty && form.phase !== 'success';
  const ask = (go: () => void) => (dirty ? (setSheet({ go }), true) : (go(), false));
  const saving = form.phase === 'waiting';
  const waiting = useRef<(() => void) | null>(null);
  const hasPressedAway = useRef(false);
  const isGone = useRef(false);

  useEffect(() => {
    const guard = saving
      ? (go: () => void) => ((waiting.current = go), true)
      : dirty
        ? (go: () => void) => (setSheet({ go }), true)
        : form.phase === 'success'
          ? () => ((hasPressedAway.current = true), false)
          : null;
    setGdDockHold({ away: formOpen, guard });
  }, [formOpen, dirty, saving, form.phase]);
  useEffect(() => {
    isGone.current = false;
    return () => {
      isGone.current = true;
      waiting.current = null;
      releaseGdDockHold();
    };
  }, []);
  useEffect(() => {
    if (saving) return;
    const go = waiting.current;
    waiting.current = null;
    if (form.phase !== 'success' || go === null) return;
    hasPressedAway.current = true;
    go();
  }, [saving, form.phase]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e: BeforeUnloadEvent) => {
      if (!hasSignedOutHere()) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** The verdict has arrived: focus its title, and on the phone scroll back to the top (4.1, 7.4 step 8). */
  const arrive = (spoken: string) => {
    setSay(spoken);
    later(() => {
      titleRef.current?.focus();
      if (!desktop) scrollRef.current?.scrollTo({ y: 0, animated: !reduced });
    }, 60);
  };

  /** Enter in a field moves to the next visible one (from the weight: the stops); in the last one it submits (4.3). */
  const enterFrom = (id: CheckInFieldId) => () => {
    const next: Partial<Record<CheckInFieldId, CheckInFieldId | 'adherence'>> = {
      weight: 'adherence',
      rhr: 'sys',
      sys: 'dia',
      muscle: 'waist',
      waist: 'hip',
      hip: 'chest',
    };
    const to = next[id];
    if (to === undefined) save();
    else form.focus(to);
  };

  const sayVerdict = (v: Verdict) => {
    const words = checkInVerdictView(v, plan, verdictContext);
    arrive(`${words.state.label}. ${words.title.map((p) => p.t).join('')}`);
  };

  const save = () => {
    if (form.phase !== 'idle') return;
    const p = form.check();
    if (p.alert !== '') {
      setAlert(p.alert);
      return;
    }
    setAlert('');
    if (form.failure !== null) {
      send();
      return;
    }
    primaryRef.current?.focus();
    setQuestion({
      words: checkInConfirmWords({
        weight: form.values.weight,
        ref: weightBefore(around.before, goal),
        saved: mode === 'edit' ? (row?.weightKg ?? null) : undefined,
        units,
        first,
      }),
      mode,
      checkInId: savedId,
    });
    setIsAsked(true);
  };

  const confirm = () => {
    if (!isConfirming) return;
    setIsAsked(false);
    send();
  };

  const send = () => {
    const isEdit = mode === 'edit';
    const savedIn = visitRef.current;
    const isSameVisit = () => visitRef.current === savedIn;
    if (offline) {
      form.fail(saveFailure(null, isEdit ? 'edit' : 'form', true, form.unclear));
      later(() => primaryRef.current?.focus(), 0);
      return;
    }
    // Edit inputs sends only what changed; the server keeps every reading left out (fix round 1).
    const body = isEdit ? checkInEditPayload(form.values, units, form.initial) : null;
    const newBody = isEdit ? null : checkInPayload(form.values, units);
    const values = form.values;
    const typed = JSON.stringify(newBody);
    const lastTry = newBody === null ? null : form.lastTry.current;
    const isSameTry = lastTry?.typed === typed;
    const looksFirst = lastTry !== null && lastTry.checkInId === undefined;
    const tried = isSameTry || looksFirst ? lastTry : null;
    const newestBefore = tried === null ? newestCompleted(target.items)?.id : tried.newestBefore;
    const dueId = isEdit || isSameTry ? lastTry?.checkInId : target.due?.id;
    const edit = body === null || savedId === null ? null : { checkInId: savedId, input: body };
    const fresh =
      newBody === null
        ? null
        : { ...newBody, ...(dueId === undefined ? {} : { checkInId: dueId }) };
    const sending = edit ?? fresh;
    if (sending === null) throw new Error('checkIn.save: an edit with no check-in on screen');
    const unconfirmedTry: CheckInTry = {
      typed,
      checkInId: dueId,
      newestBefore,
      isSaved: false,
      failure: saveFailure(new TypeError('not confirmed'), 'form', false, null),
    };
    keptCheckIns.keep(
      keptAt,
      {
        values,
        initial: form.initial,
        units,
        newestBefore,
        lastTry: isEdit ? null : unconfirmedTry,
        sending,
      },
      sending,
    );
    hasPressedAway.current = false;
    form.setPhase('waiting');
    setSheet(null);
    setSay(isEdit ? 'Re-running.' : 'Analyzing.');
    const fail = (f: CheckInFailure) => {
      if (!isSameVisit()) return;
      form.setPhase('idle');
      form.fail(f);
      setAlert(`${f.title} ${f.sentence}`);
      later(() => primaryRef.current?.focus(), 0);
      // The alert comes to rest clear of the bar once the pane has its new height (4.1).
      later(
        () =>
          document
            .getElementById('check-in-alert')
            ?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }),
        300,
      );
    };
    const wasOnline = onlineManager.isOnline();
    const onError = (error: unknown, wasAway: boolean) => {
      console.error('[checkIn.save] failed', {
        operation: isEdit ? 'checkIn.update' : 'checkIn.complete',
        clientId,
        error,
      });
      if (!isSameVisit()) {
        if (!wasAway) sayUnseen(checkInFailedSave(place), error, wasOnline);
        return;
      }
      const isDone = isAlreadyCompleted(error) || isAlreadySaved(error);
      if (dueId !== undefined && newBody !== null && isDone) {
        showCompleted(dueId, newBody);
        return;
      }
      const failure = saveFailure(error, isEdit ? 'edit' : 'form', false, form.unclear);
      if (newBody !== null && lostSaveCause(error) !== null)
        form.lastTry.current = {
          typed,
          checkInId: dueId,
          newestBefore,
          isSaved: isAlreadySaved(error),
          failure,
        };
      else if (isSameTry && isRefusal(error)) form.lastTry.current = null;
      if (newBody !== null && isAlreadySaved(error)) {
        showNewest(newBody, failure);
        return;
      }
      fail(failure);
      if (!isEdit) target.refused(error);
    };
    const onAnswer = (data: { checkInId: string; verdict: Verdict }) => {
      keptCheckIns.saved(sending);
      if (!isSameVisit()) return;
      form.setPhase('success');
      const id = data.checkInId;
      // The address becomes the finished check-in's, so a reload keeps it (S07 bug 23); `from` stays.
      const moveAddress = () => {
        if (isGone.current || hasPressedAway.current || isEdit) return;
        if (checkInAddressed(window.location.pathname, clientId) === null)
          window.history.replaceState(
            null,
            '',
            `/clients/${clientId}/check-ins/${id}${window.location.search}`,
          );
      };
      void Promise.all([
        wait(AFTER_ANSWER_MS),
        queryClient.query({ queryKey: qk.checkIn(id), queryFn: () => api.checkIns.get(id) }),
      ]).then(
        () => {
          if (!isSameVisit()) return;
          setSent(form.values);
          setApplied(null);
          forgetReason();
          setDirection(1);
          setEditing(false);
          setShown(id);
          moveAddress();
          sayVerdict(data.verdict);
        },
        // Saved, but the finished check-in did not load: the cannot-load note offers a retry (state 20).
        (error: unknown) => {
          console.error('[checkIn.save] saved, but the check-in did not load', {
            operation: 'checkIn.get',
            checkInId: id,
            error,
          });
          if (!isSameVisit()) return;
          setShown(id);
          moveAddress();
        },
      );
    };
    const sayIfUnseen = () => {
      if (isSameVisit() && complete.isShowing()) return;
      if (keptCheckIns.read(keptAt) === undefined) return;
      sayUnseen(checkInFailedSave(place), new TypeError('the first try was not confirmed'), true);
    };
    const unconfirmed = (failure: CheckInFailure) => {
      fail(failure);
      sayIfUnseen();
    };
    const showNewest = (
      body: CheckInBody,
      otherwise: CheckInFailure,
      onNone = () => unconfirmed(otherwise),
    ) => {
      const options = clientCheckInsQueryOptions(clientId);
      queryClient
        .cancelQueries({ queryKey: options.queryKey, exact: true })
        .then(() => queryClient.query({ ...options, staleTime: 0, networkMode: 'always' }))
        .then(
          ({ items }) => {
            const newest = newestCompleted(items);
            if (newest === null || newest.id === newestBefore) onNone();
            else showCompleted(newest.id, body);
          },
          (error: unknown) => {
            console.error('[checkIn.save] may be saved, but the check-ins did not load', {
              operation: 'checkIn.list',
              clientId,
              error,
            });
            unconfirmed(otherwise);
          },
        );
    };
    const showCompleted = (id: string, body: CheckInBody) => {
      const otherwise = alreadyCompletedFailure(id);
      queryClient
        .query({
          queryKey: qk.checkIn(id),
          queryFn: () => api.checkIns.get(id),
          staleTime: 0,
          networkMode: 'always',
        })
        .then(
          (done) => {
            const was = parseStoredVerdict(done.engineOutput);
            if (was.ok && was.verdict !== null && holdsCheckIn(done, body))
              onAnswer({ checkInId: id, verdict: was.verdict });
            else unconfirmed(otherwise);
          },
          (error: unknown) => {
            console.error('[checkIn.save] already completed, but the check-in did not load', {
              operation: 'checkIn.get',
              checkInId: id,
              error,
            });
            unconfirmed(otherwise);
          },
        );
    };
    const answers = { onSuccess: onAnswer, onError };
    if (edit !== null) update.send(edit, answers);
    else if (newBody !== null && fresh !== null) {
      const sendNew = () => {
        if (!isSameVisit()) {
          if (looksFirst) sayIfUnseen();
          return;
        }
        complete.send(fresh, answers);
      };
      if (looksFirst) showNewest(newBody, lastTry.failure, lastTry.isSaved ? undefined : sendNew);
      else sendNew();
    }
  };

  const applying = applyPhase !== 'idle';

  const sayUnseen = (
    failedSave: ReturnType<typeof checkInFailedSave>,
    error: unknown,
    wasOnline: boolean,
  ) => {
    const isNewerOut = queryClient.isMutating({
      predicate: (mutation) => {
        const save = failedSaveOf(mutation.meta);
        return (
          save?.place?.href === failedSave.place.href &&
          save.words.failed === failedSave.words.failed
        );
      },
    });
    if (isNewerOut === 0) raise({ ...failedSave, wasOnline }, undefined, error);
  };

  const startEdit = () => {
    if (row === undefined || applying) return;
    // Every reading from the stored check-in, so a reload pre-fills the same as right after a save.
    form.reset(checkInEditValues(row, units));
    if (canRestore)
      form.restore({ ...checkInEditValues(row, units), ...changedValues(typedBefore) });
    setDirection(-1);
    setEditing(true);
  };

  const endEdit = () =>
    ask(() => {
      setSheet(null);
      setDirection(1);
      setEditing(false);
    });

  const sendApply = (askedFor: string, reason: string | undefined) => {
    if (applying) return;
    applyReason.current = reason;
    setApplyError(null);
    setAlert('');
    setApplyPhase('waiting');
    setSay('Re-solving the plan.');
    const wasOnline = onlineManager.isOnline();
    const input = { checkInId: askedFor, ...(reason === undefined ? {} : { reason }) };
    apply.send(input, {
      onSuccess: (result) => {
        applyReason.current = undefined;
        setApplyPhase('success');
        void settleApply(askedFor, result, () => shownRef.current, wait(AFTER_ANSWER_MS)).then(
          (landed) => {
            setApplyPhase('idle');
            if (landed === null) return;
            setApplied(landed);
            setSay(`Draft plan v${landed.plan.version} is ready.`);
          },
        );
      },
      onError: (error, wasAway) => {
        if (needsReason(error) && shownRef.current === askedFor) {
          setApplyPhase('idle');
          if (hasSignedOutHere()) return;
          reasonSheet.ask(askedFor, {
            line: reasonLine('A new draft is not started', error.detail),
            actLabel: 'Override and start the draft',
          });
          return;
        }
        console.error('[checkIn.apply] failed', {
          operation: 'checkIn.apply',
          checkInId: askedFor,
          error,
        });
        setApplyPhase('idle');
        if (shownRef.current !== askedFor) {
          if (!wasAway) sayUnseen(adjustmentFailedSave(place), error, wasOnline);
          return;
        }
        const words = applyFailure(
          wasOnline ? error : new NotSentError('checkIn.apply: offline', true),
          applyError,
        );
        setApplyError(words);
        setAlert(words);
      },
    });
  };

  const runApply = () => {
    if (savedId !== null) sendApply(savedId, applyReason.current);
  };

  const show = (id: string, dir: 1 | -1) => {
    // Earlier, Later and Edit inputs wait for an Apply in flight (item 3).
    if (applying) return;
    forgetReason();
    setDirection(dir);
    setApplied(null);
    setSent(null);
    setAlert('');
    setShown(id);
    window.history.replaceState(
      null,
      '',
      `/clients/${clientId}/check-ins/${id}${window.location.search}`,
    );
  };
  const vitalsHref = `/clients/${clientId}/vitals/new`;
  const draftHref = `/clients/${clientId}/plan`;

  return {
    mounted,
    desktop,
    reduced,
    offline,
    mode,
    clientId,
    visit,
    name,
    first,
    units,
    goal,
    bodyFat,
    plan,
    around,
    row,
    verdict,
    view,
    form,
    direction,
    open,
    toggleOpen: () => setOpen((o) => !o),
    formOpen,
    noteBox: gdPageNoteBox(desktop ? contentStart : null, insets.bottom),
    dirty,
    saving,
    ask,
    say,
    alert,
    sheet,
    keepEditing: () => setSheet(null),
    discard: () => {
      const go = sheet?.go;
      setSheet(null);
      setAlert('');
      if (!isStillOut) keptCheckIns.forget(keptAt);
      form.reset(form.initial);
      void list.refetch();
      go?.();
    },
    titleRef,
    primaryRef,
    primaryBox: boxFocus(primaryRef),
    headRef,
    againRef,
    againBox: boxFocus(againRef),
    keepRef,
    keepBox: boxFocus(keepRef),
    scrollRef,
    enterFrom,
    announce: setSay,
    phone: detail.data?.client.phone ?? null,
    save,
    isConfirming,
    confirmWords: question?.words ?? null,
    confirm,
    closeConfirm: () => setIsAsked(false),
    checkAgain: () => {
      setIsAsked(false);
      form.checkWeight();
    },
    checkAgainRef,
    checkAgainBox: boxFocus(checkAgainRef),
    confirmRef,
    saveBox,
    confirmBox: (el: HTMLElement | null) => {
      saveBox.current = el;
      boxFocus(confirmRef)(el);
    },
    startEdit,
    endEdit,
    leaveDone: () => ask(leave.done),
    applyPhase,
    applying,
    applyError,
    applied,
    runApply,
    reason: reasonSheet,
    sent: savedId !== null && sent !== null ? sent : null,
    fromToday,
    nextClient,
    nextBatch: () => {
      if (nextClient === null) return;
      const rest = nextUp.slice(1).join(',');
      setSay(`Next: ${nextClient.clientName}`);
      router.push(
        `/clients/${nextClient.clientId}/check-in?from=today${rest === '' ? '' : `&next=${rest}`}`,
      );
    },
    earlier: around.earlier === null ? null : () => show(around.earlier?.id ?? '', -1),
    later: around.later === null ? null : () => show(around.later?.id ?? '', 1),
    /** The check-in that was already completed. */
    openSaved: (id: string) => {
      form.clearFailure();
      show(id, 1);
    },
    /** The routes "Log vitals" and "Open draft" go to; the action row prefetches the one it shows (O400). */
    vitalsHref,
    draftHref,
    logVitals: () => router.push(vitalsHref),
    openDraft: () => router.push(draftHref),
    retry: () => {
      isRetrying.current = true;
      void me.refetch();
      void config.refetch();
      void detail.refetch();
      void list.refetch();
      if (savedId !== null) void saved.refetch();
    },
  };
};

export type CheckInModel = ReturnType<typeof useCheckInScreen>;

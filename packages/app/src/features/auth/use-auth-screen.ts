'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ComponentRef,
} from 'react';
import { AccessibilityInfo, type ScrollView, type View } from 'react-native';
import { api, type AuthTokens } from '@gymos/contracts';
import { useSafeAreaInsets } from '@gymos/platform';
import { GD_MS } from '@gymos/ui';
import { qk } from '../../api';
import type { GdCodeCellsProps } from '../../glass-deck/gd-code-cells-types';
import type { GdFieldProps, GdInputInstance } from '../../glass-deck/gd-field-types';
import { handoffStore } from '../handoff/handoff-store';
import { setSessionPresence } from '../shell/session-presence';
import { useAfterSessionChange } from '../shell/use-after-session-change';
import {
  AUTH_BUTTON,
  AUTH_CHECK_NEEDED,
  AUTH_FIELDS,
  AUTH_RESET_DONE,
  AUTH_RETRY,
  AUTH_SENTENCE,
  authBase,
  authFieldSpec,
  type AuthBase,
  type AuthField,
  type AuthFooterLink,
} from './auth-copy';
import { authResend, authSubmit, type AuthFlowDeps } from './auth-flow';
import { authDeal, authFormArrive } from './auth-motion';
import { authHandsOff, authPointerFine } from './auth-platform';
import {
  authAnswerGuard,
  authAsker,
  authBeginSession,
  authFollows,
  authInTransition,
  authRoutedDispatch,
} from './auth-route';
import { AUTH, authTop } from './auth-spec';
import { authFirstEmpty, createAuthStore, initialAuthState } from './auth-state';
import { useHumanCheck } from './human-check/use-human-check';
import { keepRememberedEmail, readRememberedEmail } from './remember-email/remembered-email';
import { useAuthFit } from './use-auth-fit';
import { useAuthFormElement } from './use-auth-form-element';
import { useAuthHandoff } from './use-auth-handoff';
import { useAuthLoad } from './use-auth-load';
import { useAuthLook } from './use-auth-look';
import { useLoginNotice } from './use-login-notice';

const ALL_FIELDS: readonly AuthField[] = ['name', 'email', 'phone', 'password', 'joinCode', 'code'];
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * The auth screen: one panel, five contents (auth design.md). `route` is the content's route and `onRoute`
 * moves to another; a code step shares its form's route. Holds the state, the calls and their answers, the
 * focus and the two spoken regions, the entrance and the phone fit.
 */
export const useAuthScreen = (route: AuthBase, onRoute: (base: AuthBase) => void) => {
  const look = useAuthLook();
  const load = useAuthLoad(look.reduced);
  const mounted = load.phase !== null;
  const { isUnconfirmed } = useLoginNotice(mounted);
  const [store] = useState(() =>
    createAuthStore(initialAuthState(route, isUnconfirmed, readRememberedEmail())),
  );
  const [prerendered] = useState(() => initialAuthState(route));
  const state = useSyncExternalStore(store.subscribe, store.get, () => prerendered);
  const { dispatch } = store;
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const afterSessionChange = useAfterSessionChange();
  const [, startTransition] = useTransition();
  const phone = look.breakpoint === 'phone';
  const ready = load.phase === 'form';
  // The panel's own resize starts only when the deal has ended: until then its box is mid-flight, and a
  // resize measured from it would start from the wrong place (7.1).
  const [dealtIn, setDealtIn] = useState(false);
  const settled = ready && dealtIn;
  const fit = useAuthFit({
    phone,
    top: phone
      ? insets.top + authTop(look.height - insets.top - insets.bottom)
      : insets.top + AUTH.desktop.padding,
    windowHeight: look.height,
    floor: insets.top + AUTH.fitFloor,
    rideKey: state.view,
    ready: settled,
  });

  useAuthFormElement(fit.form, state.phase === 'success');
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const dealt = useRef<ComponentRef<typeof View>>(null);
  const panel = useRef<ComponentRef<typeof View>>(null);
  const inputs = useRef<Partial<Record<AuthField, GdInputInstance | null>>>({});
  const setInput = useMemo(
    () =>
      Object.fromEntries(
        ALL_FIELDS.map((field) => [
          field,
          (node: GdInputInstance | null) => {
            inputs.current[field] = node;
          },
        ]),
      ) as Record<AuthField, (node: GdInputInstance | null) => void>,
    [],
  );
  const busy = useRef(false);
  const { reduced } = look;

  // The entrance (7.1): once, on the first client render that draws the screen.
  useEffect(() => {
    if (!mounted) return;
    const timer = setTimeout(() => setDealtIn(true), reduced ? 0 : GD_MS.card);
    return () => clearTimeout(timer);
    // The entrance plays once.
  }, [mounted]);
  useLayoutEffect(() => {
    if (mounted) authDeal(fit.brand.current, dealt.current, reduced);
    // Only when the screen first draws: a later change of the motion setting must not replay it.
  }, [mounted]);
  useLayoutEffect(() => {
    if (!ready) return;
    authFormArrive(fit.form.current, reduced);
    const first = authFirstEmpty(state.view, state.values);
    if (authPointerFine() && first !== undefined) inputs.current[first]?.focus();
    // Only when the form first arrives.
  }, [ready]);

  // An answer may be used only while the screen is mounted and has not changed content since its request.
  const guard = useRef<ReturnType<typeof authAnswerGuard> | null>(null);
  guard.current ??= authAnswerGuard();
  const answers = guard.current;
  const view = useRef(state.view);
  view.current = state.view;
  answers.showing(state.view);
  useEffect(() => {
    answers.mounted();
    return answers.unmounted;
  }, [answers]);
  // The browser's back and forward change the route under the screen: follow it (auth-route.ts).
  const asker = useRef<ReturnType<typeof authAsker> | null>(null);
  asker.current ??= authAsker();
  const routes = asker.current;
  routes.seen(route);
  const idle = state.phase === 'idle';
  useEffect(() => {
    if (authFollows({ idle, asked: routes.asked(), viewBase: authBase(view.current), route }))
      dispatch({ type: 'go', view: route, fine: authPointerFine() });
  }, [route, idle, routes]);
  const ask = (base: AuthBase) => routes.ask(base, route, onRoute);

  useEffect(() => {
    const { target } = state.focus;
    if (target === null) return;
    if (target === 'panel') panel.current?.focus();
    else inputs.current[target]?.focus();
  }, [state.focus]);
  // Native screen readers need the call; react-native-web's is an empty function, where the regions speak.
  useEffect(() => {
    if (state.live.text !== '') AccessibilityInfo.announceForAccessibility(state.live.text);
  }, [state.live]);
  useEffect(() => {
    if (state.alert.text !== '') AccessibilityInfo.announceForAccessibility(state.alert.text);
  }, [state.alert]);
  useEffect(() => {
    if (ready) scroller.current?.scrollTo({ y: 0, animated: !reduced });
    // On a change of content only (7.6).
  }, [state.view]);

  const humanCheck = useHumanCheck(state.view, () =>
    dispatch({ type: 'say', text: AUTH_CHECK_NEEDED }),
  );
  const resendBusy = useRef(false);
  const beginSession = (tokens: AuthTokens) =>
    authBeginSession(tokens, {
      setPresence: setSessionPresence,
      setMe: (me) => queryClient.setQueryData(qk.me, me),
      go: authInTransition(startTransition, () => afterSessionChange('/')),
    });
  const handoff = useAuthHandoff({ panel, seat: dealt, form: fit.form }, reduced, {
    forget: () => dispatch({ type: 'forget' }),
    say: (text) => dispatch({ type: 'say', text }),
    // The session went while the hand-off ran (a 401): sign in again, with the trouble notice.
    reopen: () => {
      dispatch({ type: 'forget' });
      dispatch({ type: 'faulted', fine: authPointerFine(), from: view.current });
    },
  });
  const flow: AuthFlowDeps = {
    api,
    human: humanCheck.ask,
    state: store.get,
    dispatch: authRoutedDispatch(dispatch, ask),
    busy,
    resendBusy,
    guard: answers.take,
    pointerFine: authPointerFine,
    wait,
    rememberEmail: keepRememberedEmail,
    clearSession: () => setSessionPresence(false),
    // Web: the session and Today's route begin with the answer, so Today loads while the check draws
    // (O200), and after the hold the panel is handed to it (7.9). Native: the session begins after the hold.
    begin: (tokens: AuthTokens) => {
      if (authHandsOff() && handoffStore.begin()) beginSession(tokens);
    },
    signedIn: (tokens: AuthTokens) => {
      if (authHandsOff()) handoffStore.release();
      else beginSession(tokens);
    },
    leaving: () => handoffStore.get().phase === 'flying',
    callOff: handoff.callOff,
  };
  /**
   * A fault of the app that left the flow (a reducer's impossible-state check): an error boundary does not see a
   * handler's error (https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary),
   * so it is logged here and the form opens again with the trouble notice, its primary the retry.
   */
  const fault = (operation: string) => (cause: unknown) => {
    console.error(`[auth.${operation}] failed in the app`, {
      operation: `auth.${operation}`,
      cause,
    });
    flow.dispatch({ type: 'faulted', fine: authPointerFine(), from: store.get().view });
  };
  const submit = () => {
    authSubmit(flow).catch(fault(store.get().view));
  };

  /** A link in the panel. While a submit waits, every link does nothing (8.1). */
  const go = (to: AuthFooterLink['to']) => {
    if (store.get().phase !== 'idle') return;
    if (to === 'resend') return void authResend(flow).catch(fault(`${store.get().view}Resend`));
    const next = to === 'details' ? 'signup' : to;
    dispatch({ type: 'go', view: next, fine: authPointerFine(), keep: to === 'details' });
    ask(authBase(next));
  };

  const remember = (on: boolean) => dispatch({ type: 'remember', on });
  const forgetEmail = () => {
    if (store.get().phase !== 'idle') return;
    keepRememberedEmail('');
    dispatch({ type: 'forgetEmail' });
  };

  const shared = (field: AuthField) => ({
    id: `${state.view}-${field}`,
    value: state.values[field],
    onChangeText: (value: string) => dispatch({ type: 'edit', field, value }),
    error: state.errors[field],
    shakeTrigger: state.shake.field === field ? state.shake.n : 0,
    inputRef: setInput[field],
  });
  const field = (name: AuthField): GdFieldProps => {
    const spec = authFieldSpec(state.view, name);
    const plain = spec.autoCapitalize !== 'words';
    return {
      ...shared(name),
      label: spec.label,
      required: spec.required,
      placeholder: spec.placeholder,
      helper: spec.helper,
      password: spec.password === true,
      input: {
        autoComplete: spec.autoComplete as NonNullable<GdFieldProps['input']>['autoComplete'],
        autoCapitalize: spec.autoCapitalize,
        ...(plain ? { autoCorrect: false, spellCheck: false } : {}),
        ...(spec.inputMode === undefined ? {} : { inputMode: spec.inputMode }),
        returnKeyType: AUTH_FIELDS[state.view].at(-1) === name ? 'go' : 'next',
        onSubmitEditing: submit,
      },
    };
  };
  const code = (): GdCodeCellsProps => ({
    ...shared('code'),
    helper: state.codeHelper,
    onSubmitEditing: submit,
  });

  return {
    state,
    look,
    insets,
    load,
    ready,
    settled,
    fit,
    humanCheck,
    scroller,
    dealt,
    panel,
    handoff,
    sentence: state.done ? AUTH_RESET_DONE : AUTH_SENTENCE[state.view],
    buttonLabel: state.retry ? AUTH_RETRY : AUTH_BUTTON[state.view].idle,
    waitingLabel: AUTH_BUTTON[state.view].waiting,
    submit,
    go,
    remember,
    forgetEmail,
    field,
    code,
  };
};

export type AuthController = ReturnType<typeof useAuthScreen>;

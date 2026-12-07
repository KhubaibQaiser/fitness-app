'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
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
import { setSessionPresence } from '../shell/session-presence';
import { useAfterSessionChange } from '../shell/use-after-session-change';
import {
  AUTH_BUTTON,
  AUTH_FIELDS,
  AUTH_RESET_DONE,
  AUTH_RETRY,
  AUTH_SENTENCE,
  authBase,
  authFieldSpec,
  authValidate,
  type AuthBase,
  type AuthField,
  type AuthFooterLink,
  type AuthView,
} from './auth-copy';
import { authDeal, authFormArrive } from './auth-motion';
import { describeAuthFailure, type AuthOp } from './auth-outcomes';
import { authPointerFine } from './auth-platform';
import { AUTH, authTop } from './auth-spec';
import { authReduce, initialAuthState } from './auth-state';
import { useAuthFit } from './use-auth-fit';
import { useAuthLoad } from './use-auth-load';
import { useAuthLook } from './use-auth-look';

const OP: Record<AuthView, AuthOp> = {
  signin: 'signin',
  signup: 'signupStart',
  code: 'signupConfirm',
  forgot: 'forgot',
  reset: 'reset',
};
const ALL_FIELDS: readonly AuthField[] = ['name', 'email', 'phone', 'password', 'joinCode', 'code'];
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * The auth screen: one panel, five contents (auth design.md). `route` is the content's route and `onRoute`
 * moves to another; a code step shares its form's route. Holds the state, the calls and their answers, the
 * focus and the two spoken regions, the entrance and the phone fit.
 */
export const useAuthScreen = (route: AuthBase, onRoute: (base: AuthBase) => void) => {
  const [state, dispatch] = useReducer(authReduce, route, initialAuthState);
  const look = useAuthLook();
  const insets = useSafeAreaInsets();
  const load = useAuthLoad();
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
    rideKey: state.view,
    ready: settled,
  });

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
  const mounted = load.phase !== null;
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
    if (authPointerFine() && state.view === 'signin') inputs.current.email?.focus();
    // Only when the form first arrives.
  }, [ready]);

  // The browser's back and forward change the route under the screen: follow it.
  const view = useRef(state.view);
  view.current = state.view;
  useEffect(() => {
    if (authBase(view.current) !== route)
      dispatch({ type: 'go', view: route, fine: authPointerFine() });
  }, [route]);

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

  /** Success (7.8): the check draws, then the app's own route change; a reset waits so the sentence can be read. */
  const enter = async (tokens: AuthTokens, from: AuthView) => {
    dispatch({ type: 'succeeded' });
    await wait(from === 'reset' ? AUTH.leaveMs.reset : AUTH.leaveMs.default);
    setSessionPresence(true);
    queryClient.setQueryData(qk.me, tokens.me);
    startTransition(() => {
      afterSessionChange('/');
    });
  };

  const submit = async () => {
    if (busy.current || state.phase !== 'idle') return;
    dispatch({ type: 'submit' });
    const { view: from, values } = state;
    if (Object.keys(authValidate(from, values)).length > 0) return;
    busy.current = true;
    const email = values.email.trim();
    try {
      if (from === 'signin') await enter(await api.login(email, values.password), from);
      else if (from === 'signup') {
        const joinCode = values.joinCode.trim();
        await api.signupCoachStart({
          name: values.name.trim(),
          email,
          phone: values.phone.trim(),
          password: values.password,
          ...(joinCode.length > 0 ? { joinCode } : {}),
        });
        dispatch({ type: 'next', email, fine: authPointerFine(), details: values });
      } else if (from === 'code')
        await enter(await api.signupCoachConfirm(state.email, values.code), from);
      else if (from === 'forgot') {
        await api.forgotPassword(email);
        dispatch({ type: 'next', email, fine: authPointerFine() });
      } else {
        await api.resetPassword(state.email, values.code, values.password);
        await enter(await api.login(state.email, values.password), from);
      }
    } catch (error) {
      setSessionPresence(false);
      dispatch({ type: 'failed', outcome: describeAuthFailure(OP[from], error) });
    } finally {
      busy.current = false;
    }
  };

  const resend = async () => {
    if (state.phase !== 'idle' || state.resending) return;
    dispatch({ type: 'resend' });
    const signup = state.view === 'code';
    try {
      await (signup ? api.signupCoachResend(state.email) : api.forgotPassword(state.email));
      dispatch({ type: 'resent' });
    } catch (error) {
      dispatch({
        type: 'failed',
        outcome: describeAuthFailure(signup ? 'signupResend' : 'resetResend', error),
      });
    }
  };

  /** A link in the panel. While a submit waits, every link does nothing (8.1). */
  const go = (to: AuthFooterLink['to']) => {
    if (state.phase !== 'idle') return;
    if (to === 'resend') return void resend();
    const next = to === 'details' ? 'signup' : to;
    dispatch({ type: 'go', view: next, fine: authPointerFine(), keep: to === 'details' });
    if (authBase(next) !== route) onRoute(authBase(next));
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
        onSubmitEditing: () => void submit(),
      },
    };
  };
  const code = (): GdCodeCellsProps => ({
    ...shared('code'),
    helper: state.codeHelper,
    onSubmitEditing: () => void submit(),
  });

  return {
    state,
    look,
    insets,
    load,
    ready,
    settled,
    fit,
    scroller,
    dealt,
    panel,
    sentence: state.done ? AUTH_RESET_DONE : AUTH_SENTENCE[state.view],
    buttonLabel: state.retry ? AUTH_RETRY : AUTH_BUTTON[state.view].idle,
    waitingLabel: AUTH_BUTTON[state.view].waiting,
    submit: () => void submit(),
    go,
    field,
    code,
  };
};

export type AuthController = ReturnType<typeof useAuthScreen>;

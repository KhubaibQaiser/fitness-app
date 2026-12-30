'use client';

import { onlineManager, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import type { TextInputKeyPressEvent } from 'react-native';
import { api, type ChangePasswordInput, type Me } from '@gymos/contracts';
import { useReducedMotion } from '@gymos/ui';
import { qk } from '../../api';
import { failedSaveMeta } from '../../api/failed-save';
import { NotSentError } from '../../api/lost-save';
import type { GdInputInstance } from '../../glass-deck/gd-field/gd-field-types';
import { passwordFailedSave } from './account-failed-saves';
import {
  PASSWORD_FIELDS,
  PASSWORD_OFFLINE,
  passwordFailure,
  passwordProblems,
  passwordReducer,
  passwordStart,
  type PasswordField,
  type PasswordOutcome,
} from './account-password';

const CLOSE_MS = 900;
const CLOSE_REDUCED_MS = 400;

const selectAll = (input: unknown) => {
  if (input instanceof HTMLInputElement) input.select();
};

export const useAccountPassword = () => {
  const queryClient = useQueryClient();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  const [state, dispatch] = useReducer(passwordReducer, passwordStart);
  const currentPassword = useRef<GdInputInstance>(null);
  const newPassword = useRef<GdInputInstance>(null);
  const inputs = { currentPassword, newPassword };
  const sending = useRef<symbol>(undefined);
  const typed = useRef<ChangePasswordInput>(undefined);
  const { mutateAsync } = useMutation({
    mutationFn: async () => {
      const values = typed.current;
      if (values === undefined) throw new NotSentError('Account: no password to send', false);
      try {
        return await api.changePassword(values);
      } finally {
        typed.current = undefined;
      }
    },
    meta: failedSaveMeta(passwordFailedSave),
    networkMode: 'always',
    gcTime: 0,
    onSuccess: ({ me }) => {
      queryClient.setQueryData<Me>(qk.me, (held) => (held?.userId === me.userId ? me : held));
    },
  });

  useLayoutEffect(function resetPasswordSheetOnUnmount() {
    return () => {
      sending.current = undefined;
      setOpen(false);
      setChanged(false);
      dispatch({ type: 'reset' });
    };
  }, []);

  const succeeded = state.phase === 'success';
  useEffect(
    function schedulePasswordSheetCloseAfterSuccess() {
      if (!succeeded) return undefined;
      const timer = setTimeout(
        () => {
          sending.current = undefined;
          setOpen(false);
          setChanged(true);
          dispatch({ type: 'reset' });
        },
        reduced ? CLOSE_REDUCED_MS : CLOSE_MS,
      );
      return () => clearTimeout(timer);
    },
    [succeeded, reduced],
  );

  const fail = (outcome: PasswordOutcome) => {
    sending.current = undefined;
    dispatch({ type: 'failed', outcome });
    if (outcome.kind === 'notice') return;
    const first = PASSWORD_FIELDS.find((field) => outcome.errors[field] !== undefined);
    if (first === undefined) return;
    inputs[first].current?.focus();
    if (outcome.wrongCurrent) selectAll(inputs[first].current);
  };

  const send = async () => {
    if (sending.current !== undefined) return;
    const { values } = state;
    const errors = passwordProblems(values);
    if (Object.keys(errors).length > 0) {
      fail({ kind: 'fields', errors, wrongCurrent: false });
      return;
    }
    if (!onlineManager.isOnline()) {
      fail(PASSWORD_OFFLINE);
      return;
    }
    const attempt = Symbol('password change');
    sending.current = attempt;
    dispatch({ type: 'send' });
    try {
      typed.current = values;
      await mutateAsync();
      if (sending.current === attempt) dispatch({ type: 'changed' });
    } catch (error) {
      const outcome = passwordFailure(error);
      if (outcome.kind === 'notice')
        console.error('Account: password change failed', { cause: error });
      if (sending.current === attempt) fail(outcome);
    }
  };

  const keyPress = (event: TextInputKeyPressEvent) => {
    const { nativeEvent } = event;
    const composing = nativeEvent instanceof KeyboardEvent && nativeEvent.isComposing;
    if (nativeEvent.key !== 'Enter' || composing) return;
    event.preventDefault();
    void send();
  };

  return {
    open,
    changed,
    state,
    inputs,
    show: () => {
      dispatch({ type: 'reset' });
      setOpen(true);
    },
    close: () => {
      if (sending.current !== undefined) return;
      setOpen(false);
      dispatch({ type: 'forget' });
    },
    edit: (field: PasswordField) => (value: string) => dispatch({ type: 'edit', field, value }),
    submit: () => void send(),
    keyPress,
  };
};

export type AccountPasswordModel = ReturnType<typeof useAccountPassword>;

'use client';

import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Keyboard } from 'react-native';
import { invokeOncePerTick, resolveChainAction } from './focus-chain';
import type { FormFieldHandle } from './form-field-handle';
import type { EnterKeyHint, ReturnKeyType } from './keyboard-map';
import { KeyboardToolbar } from './keyboard-toolbar/keyboard-toolbar';

export type FocusChainBind = {
  ref: (instance: FormFieldHandle | null) => void;
  returnKeyType: ReturnKeyType;
  enterKeyHint: EnterKeyHint;
  blurOnSubmit: boolean;
  onSubmitEditing: () => void;
  onFocus: () => void;
  inputAccessoryViewID: string;
};

export type UseFocusChainOptions = {
  onSubmit?: () => void;
  /** Auth flows use Go; capture flows use Done. */
  submitKey?: 'go' | 'done';
  multiline?: readonly string[];
};

const nativeIdFromReactId = (reactId: string): string =>
  `gfc${reactId.replace(/[^a-zA-Z0-9]/g, '')}`;

export const useFocusChain = (
  names: readonly string[],
  options: UseFocusChainOptions = {},
): { bind: (name: string) => FocusChainBind; toolbar: ReactNode } => {
  const submitKey = options.submitKey ?? 'done';
  const multiline = useMemo(() => new Set(options.multiline ?? []), [options.multiline]);
  const accessoryId = nativeIdFromReactId(useId());
  const refs = useRef(new Map<string, FormFieldHandle | null>());
  const attachField = (name: string) => (instance: FormFieldHandle | null) => {
    refs.current.set(name, instance);
  };
  const [refCallbacks, setRefCallbacks] = useState(
    () => new Map(names.map((name) => [name, attachField(name)])),
  );
  const uniqueNames = new Set(names);
  const needsCallbacks =
    uniqueNames.size !== refCallbacks.size || names.some((name) => !refCallbacks.has(name));
  const callbacks = needsCallbacks
    ? new Map(names.map((name) => [name, refCallbacks.get(name) ?? attachField(name)]))
    : refCallbacks;
  if (needsCallbacks) setRefCallbacks(callbacks);
  const namesRef = useRef(names);
  const onSubmitRef = useRef(options.onSubmit);
  useLayoutEffect(
    function syncFocusChainActions() {
      namesRef.current = names;
      onSubmitRef.current = options.onSubmit;
    },
    [names, options.onSubmit],
  );
  const submitInflight = useRef(false);
  const [activeName, setActiveName] = useState<string | null>(null);

  const resolve = useCallback(
    (name: string) =>
      resolveChainAction(namesRef.current, name, {
        multiline,
        hasSubmit: onSubmitRef.current !== undefined,
        submitKey,
      }),
    [multiline, submitKey],
  );
  const drawAction = (name: string) =>
    resolveChainAction(names, name, {
      multiline,
      hasSubmit: options.onSubmit !== undefined,
      submitKey,
    });

  const focusName = useCallback((name: string) => {
    const node = refs.current.get(name);
    requestAnimationFrame(() => {
      node?.focus();
    });
  }, []);

  const submit = useCallback(() => {
    invokeOncePerTick(submitInflight, () => {
      onSubmitRef.current?.();
    });
  }, []);

  const runAction = useCallback(
    (name: string) => {
      const action = resolve(name);
      if (action.kind === 'next' && action.nextName !== null) {
        focusName(action.nextName);
        return;
      }
      if (action.kind === 'submit') {
        submit();
        return;
      }
      if (action.kind === 'dismiss') {
        Keyboard.dismiss();
      }
    },
    [focusName, resolve, submit],
  );

  const bind = (name: string): FocusChainBind => {
    const action = drawAction(name);
    return {
      ref: callbacks.get(name) ?? attachField(name),
      returnKeyType: action.returnKeyType,
      enterKeyHint: action.enterKeyHint,
      blurOnSubmit: action.blurOnSubmit,
      onSubmitEditing: () => runAction(name),
      onFocus: () => setActiveName(name),
      inputAccessoryViewID: accessoryId,
    };
  };

  const activeAction = activeName !== null ? drawAction(activeName) : null;
  const doneLabel = submitKey === 'go' && activeAction?.kind === 'submit' ? 'Go' : 'Done';

  const toolbar = (
    <KeyboardToolbar
      nativeID={accessoryId}
      canPrev={activeAction?.prevName != null}
      canNext={activeAction?.nextName != null}
      doneLabel={doneLabel}
      onPrev={() => {
        if (activeAction?.prevName != null) focusName(activeAction.prevName);
      }}
      onNext={() => {
        if (activeAction?.nextName != null) focusName(activeAction.nextName);
      }}
      onDone={() => {
        if (activeAction?.kind === 'submit') {
          submit();
          return;
        }
        Keyboard.dismiss();
      }}
    />
  );

  return { bind, toolbar };
};

'use client';

import { useLayoutEffect, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

const prevent = (event: Event) => event.preventDefault();

/**
 * Web: makes the panel's content a working form (auth design.md 8.2, 9). React Native Web renders a view with
 * `role="form"` as a `form` element and the primary as a `button`, but passes on neither a submit handler nor
 * the button's type, so both are set on the elements: the browser's own validation is off, the primary is the
 * form's submit button, and the submit event's default (a page load) is prevented. A press reaches the
 * screen as that button's press. Enter does not go through the form: React Native Web's `TextInput` prevents
 * Enter's default when it has a submit handler, so Enter reaches the screen through the input's own handler.
 * Both call the one submit function.
 * Native: `.native.ts`.
 */
export const useAuthFormElement = (
  form: RefObject<ComponentRef<typeof View> | null>,
  /** From success on the form takes no input and is out of the tab and reading order (7.8). */
  inert: boolean,
) => {
  // After every commit: the form is drawn after the first client render, and the primary again with each content.
  useLayoutEffect(() => {
    const el = form.current as unknown;
    if (!(el instanceof HTMLFormElement)) return;
    el.noValidate = true;
    el.inert = inert;
    el.querySelector('.gd-auth-go button')?.setAttribute('type', 'submit');
    el.addEventListener('submit', prevent);
    return () => el.removeEventListener('submit', prevent);
  });
};

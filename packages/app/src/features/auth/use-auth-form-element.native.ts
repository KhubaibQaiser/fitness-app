/**
 * Native has no form element: the keyboard's return key submits through each input (auth design.md 8.2), and
 * a press does nothing from success on (the button's own rule, 9.14).
 */
export const useAuthFormElement = (_form: unknown, _inert: boolean): void => undefined;

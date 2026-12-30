import type { ComponentRef, ReactNode, Ref } from 'react';
import type { TextInput, TextInputProps } from 'react-native';

/** What a ref to a `TextInput` holds. */
export type GdInputInstance = ComponentRef<typeof TextInput>;

export type GdFieldProps = {
  /** Names the input and its message line (`<id>-m`, what `aria-describedby` points at). */
  id: string;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** A required field carries the red asterisk and `aria-required`; an optional one carries nothing (9.11). */
  required?: boolean;
  placeholder?: string | undefined;
  /** The helper line under the well. An error replaces it while there is one. */
  helper?: string | undefined;
  /** The error sentence, or undefined for none. */
  error?: string | undefined;
  /** A password field: the text is hidden and the reveal button sits in the well (9.12). */
  password?: boolean;
  trailing?: { node: ReactNode; inputPadEnd: number };
  /** The well shakes once each time this goes up (a wrong password, 9.15). */
  shakeTrigger?: number;
  /** The unit at the right end of the label row, and its spoken words for the label (", in kg"; 9.36). */
  unit?: { shown: string; spoken: string } | undefined;
  /**
   * One error line for a group of narrow wells (9.37): the well takes the red edge and `aria-invalid`, and is
   * described by the group's line (its id), with no message of its own.
   */
  group?: { invalid: boolean; lineId: string } | undefined;
  /** The field was left (a group checks its fields then, 9.37). */
  onBlur?: (() => void) | undefined;
  /** For the screen to focus the first failing input (9.11). */
  inputRef?: Ref<GdInputInstance>;
  /** Keyboard and autofill hints the screen knows; nothing else is passed through. */
  input?: Pick<
    TextInputProps,
    | 'autoComplete'
    | 'autoCapitalize'
    | 'autoCorrect'
    | 'spellCheck'
    | 'inputMode'
    | 'keyboardType'
    | 'returnKeyType'
    | 'textContentType'
    | 'onSubmitEditing'
    | 'onKeyPress'
  >;
};

export type GdFieldMessageProps = {
  /** The message line's id, what the input's `aria-describedby` names. */
  id: string;
  helper: string | undefined;
  error: string | undefined;
};

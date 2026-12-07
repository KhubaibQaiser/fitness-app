import type { ReactNode } from 'react';
import type { TextStyle } from 'react-native';
import type { GdGoPhase } from '@gymos/ui';

/** What the primary button is doing after a submit (shared design.md 9.14). */
export type GdButtonForm = {
  phase: GdGoPhase;
  /** The words while it waits ("Signing in…"). */
  waitingLabel: string;
};

export type GdGoBodyProps = {
  /** The button's own words. */
  label: string;
  form: GdButtonForm;
  /** The label's type style and the text colour on the lens. */
  textStyle: TextStyle;
  color: string;
  /** The primary's trailing arrow, which is hidden (but keeps its space) after a submit. */
  arrow: ReactNode;
};

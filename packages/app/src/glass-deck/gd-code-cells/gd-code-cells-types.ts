import type { Ref } from 'react';
import type { GdCodeCell } from '@gymos/ui';
import type { GdInputInstance } from '../gd-field/gd-field-types';

export type GdCodeCellsProps = {
  /** Names the input and its message line (`<id>-m`). */
  id: string;
  /** The field's label; the required asterisk is added. */
  label?: string;
  value: string;
  /** Gets digits only and the first six (9.13), whatever was typed or pasted. */
  onChangeText: (digits: string) => void;
  helper?: string | undefined;
  error?: string | undefined;
  /** The row of cells shakes once each time this goes up (a wrong code, 9.15). */
  shakeTrigger?: number;
  inputRef?: Ref<GdInputInstance>;
  /** Enter (web) or the keyboard's return key submits the form the code is in. */
  onSubmitEditing?: () => void;
};

export type GdCodeCellProps = {
  cell: GdCodeCell;
  /** The input has focus, so the active cell takes the focus look and, while empty, the caret. */
  focused: boolean;
  /** Edge colour of an error, on every cell. */
  edge: string | undefined;
  /** The digit arrives (scale and fade); false when the cell shows an existing value. */
  arrive: boolean;
  delayMs: number;
};

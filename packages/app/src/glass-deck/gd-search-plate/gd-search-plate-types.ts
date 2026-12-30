import type { ReactNode, Ref } from 'react';
import type { GlassLook } from '@gymos/ui';
import type { GdInputInstance } from '../gd-field/gd-field-types';

export type GdSearchChip = { id: string; label: string; count: number };

export type GdSearchWellProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** Return on the keyboard (Enter in the search). */
  onSubmit?: (() => void) | undefined;
  /** The list the search narrows (`aria-controls`). */
  listId?: string | undefined;
  /** For the screen's "/" key: focus the field and select its text. */
  inputRef?: Ref<GdInputInstance>;
};

export type GdSearchPlateProps = GdSearchWellProps & {
  look: GlassLook;
  /** The chips in order, each with its count for the current search. */
  chips: readonly GdSearchChip[];
  /** The chosen chip's id. */
  chip: string;
  onChip: (id: string) => void;
  /** Names the chip group ("Show" on Clients). */
  chipsLabel: string;
  /** Rows have passed beneath it: near glass with its shadow (9.17). */
  pinned: boolean;
  /** The list is loading: `aria-busy`, the counts hidden. */
  busy?: boolean;
  /** A control at the end of the search row, level with the well (Clients' order button, 5.2). */
  end?: ReactNode;
  /** A test id for the plate's box (the route skeleton's geometry check). */
  testID?: string;
};

import type { GlassLook } from '../../glass/rules';
import type { GdListLayout, GdRowKind } from '../gd-list-logic';

export type GdListRowProps = {
  name: string;
  /** Sets the status line's icon and colour; `statusText` is its words (one line, ellipsis). */
  statusKind: GdRowKind;
  statusText: string;
  /** The trailing figure ("19 d"), normal figures. */
  figure?: string;
  layout: GdListLayout;
  /** The selected row: no hover, and a 650 name on desktop. */
  selected?: boolean;
  /** The focus lens is under this row: the status line and figure turn to `ink`. */
  onLens: boolean;
  done?: boolean;
  /** A done row's disc goes quiet (Today's cleared day, `gdTokenLook`). */
  quiet?: boolean;
  look: GlassLook;
  /** Play the 240 ms fade from .3 when the row mounts (its page just landed over a waiting row). */
  arrive?: boolean;
  /** The whole row is one button; this is its accessible name, the screen's words (name and status). */
  accessibilityLabel: string;
  onPress: () => void;
};

import type { ReactNode } from 'react';
import type { GlassLook } from '../glass/rules';
import { GdFarPlate } from './gd-far-plate/gd-far-plate';
import { GD_LIST, gdTrayHeight, type GdListLayout } from './gd-list-logic';

/**
 * The list tray (shared design.md 9.16, Clients' version, O200): one surface of far glass for every row, radius
 * 28, no drop shadow, 8 px of padding on every side, rows edge to edge. Its height is known from the count, so a
 * long list never reflows. No rows, no tray. Put the focus lens first in `children`, under the rows.
 */
export const GdListTray = ({
  count,
  layout,
  look,
  children,
}: {
  count: number;
  layout: GdListLayout;
  look: GlassLook;
  children: ReactNode;
}) =>
  count === 0 ? null : (
    <GdFarPlate
      look={look}
      radius={GD_LIST.tray.radius}
      style={{
        height: gdTrayHeight(count, layout),
        paddingVertical: GD_LIST.tray.padY,
        paddingHorizontal: GD_LIST.tray.padX,
      }}
    >
      {children}
    </GdFarPlate>
  );

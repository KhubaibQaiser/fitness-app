import { GD_BUTTON } from './gd-controls-spec';
import type { GdIconUse } from './gd-icon/gd-icon-strokes';
import type { GdTypeRole } from './type-roles';

export type GdButtonKind =
  'action' | 'primary' | 'quiet' | 'btn2' | 'btnq' | 'cancel' | 'hero' | 'header';

export type GdButtonLook = {
  /** Fixed height (`act`) or minimum height (`btn2`). */
  height: number;
  heightIsMin: boolean;
  radius: number;
  padX: number;
  /** A smaller padding before a leading icon (the header primary's 10); else `padX`. */
  padStart?: number;
  gap: number;
  /** The type role and whether it takes the heavier weight (650). */
  role: GdTypeRole;
  /** The button's own size and line height where no role of section 5 names it (the header primary's 14/20). */
  type: { size: number; line: number } | undefined;
  heavy: boolean;
  /** What is behind the label: nothing, the lens fill, far glass or the field well. */
  ground: 'none' | 'lens' | 'far' | 'field';
  /** A trailing arrow that moves 3 px on hover. */
  arrow: boolean;
  /** The primary's two shadow layers, as CSS. */
  shadow: string | undefined;
  /** The size and stroke of a leading icon. */
  iconUse: GdIconUse;
};

/**
 * What each button kind is (9.2). `todayRow` is the phone Today row's 46 high, radius 14, 15 px buttons
 * (today.html `.actions .act`); it only exists on the phone, so a caller passes it for the phone.
 */
export const gdButtonLook = (kind: GdButtonKind, todayRow = false): GdButtonLook => {
  const act = {
    height: todayRow ? GD_BUTTON.todayRowHeight : GD_BUTTON.actHeight,
    heightIsMin: false,
    radius: todayRow ? GD_BUTTON.todayRowRadius : GD_BUTTON.actRadius,
    padX: 0,
    gap: GD_BUTTON.actGap,
    role: todayRow ? ('buttonTodayRow' as const) : ('button' as const),
    type: undefined,
    heavy: false,
    arrow: false,
    shadow: undefined,
    iconUse: 'default' as const,
  };
  switch (kind) {
    case 'action':
      return { ...act, ground: 'none' };
    case 'quiet':
      return { ...act, ground: 'far' };
    case 'cancel':
      return { ...act, ground: 'field' };
    case 'primary':
      return { ...act, ground: 'lens', heavy: true, arrow: true, shadow: GD_BUTTON.primaryShadow };
    case 'hero':
      // Today's "Open Clients" under the cleared ring (today.html `.act.hero-go.glass.g1`, 4.3).
      return {
        ...act,
        height: GD_BUTTON.hero.height,
        padX: GD_BUTTON.hero.padX,
        role: 'button',
        ground: 'far',
        arrow: true,
      };
    case 'header':
      // A screen's primary in its header ("New client"): the primary's lens and ink in a 40 px box, 14/20 at
      // 500, an 18 px leading icon, no arrow and no shadow (a column's edge would cut it).
      return {
        ...act,
        height: GD_BUTTON.header.height,
        radius: GD_BUTTON.header.radius,
        padX: GD_BUTTON.header.padEnd,
        padStart: GD_BUTTON.header.padStart,
        gap: GD_BUTTON.header.gap,
        role: 'button',
        type: GD_BUTTON.header.type,
        ground: 'lens',
        iconUse: 'headerPlus',
      };
    case 'btn2':
      return {
        ...act,
        height: GD_BUTTON.btn2.minHeight,
        heightIsMin: true,
        radius: GD_BUTTON.btn2.radius,
        padX: GD_BUTTON.btn2.padX,
        role: 'button',
        ground: 'lens',
        heavy: true,
      };
    case 'btnq':
      // The 404's "View clients" (inbox design.md 5.12, the prototype's `.btnq`): btn2's box on far glass, 500.
      return {
        ...act,
        height: GD_BUTTON.btn2.minHeight,
        heightIsMin: true,
        radius: GD_BUTTON.btn2.radius,
        padX: GD_BUTTON.btn2.padX,
        role: 'button',
        ground: 'far',
      };
    default: {
      const never: never = kind;
      throw new Error(`unknown button kind ${String(never)}`);
    }
  }
};

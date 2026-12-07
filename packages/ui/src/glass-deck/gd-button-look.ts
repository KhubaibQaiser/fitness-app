import { GD_BUTTON } from './gd-controls-spec';
import type { GdTypeRole } from './type-roles';

export type GdButtonKind = 'action' | 'primary' | 'quiet' | 'btn2' | 'cancel' | 'hero';

export type GdButtonLook = {
  /** Fixed height (`act`) or minimum height (`btn2`). */
  height: number;
  heightIsMin: boolean;
  radius: number;
  padX: number;
  gap: number;
  /** The type role and whether it takes the heavier weight (650). */
  role: GdTypeRole;
  heavy: boolean;
  /** What is behind the label: nothing, the lens fill, far glass or the field well. */
  ground: 'none' | 'lens' | 'far' | 'field';
  /** A trailing arrow that moves 3 px on hover. */
  arrow: boolean;
  /** The primary's two shadow layers, as CSS. */
  shadow: string | undefined;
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
    heavy: false,
    arrow: false,
    shadow: undefined,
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
    default: {
      const never: never = kind;
      throw new Error(`unknown button kind ${String(never)}`);
    }
  }
};

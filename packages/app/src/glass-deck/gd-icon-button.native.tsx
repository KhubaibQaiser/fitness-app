import type { ReactNode } from 'react';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_ICON_BUTTON, GdFarPlate, GdTooltip } from '@gymos/ui';
import { GdPressable } from './gd-pressable';
import { useGdIconButtonLook } from './use-gd-icon-button-look.native';

/**
 * Native: a round icon button: a far-glass disc `seat` wide in a 44 px touch target, the Glass Deck press, and
 * whatever it is given inside. `name` is its accessible name. `flat` draws the disc with no edge or drop shadow, as
 * shared 9.41's help button (the search plate's far plate, `GdFarPlate`); web gets the same from its screen's
 * stylesheet (`tools-web-css.ts`, `.hb .gd-glass{box-shadow:none}`). Web: `gd-icon-button.tsx`.
 */
export const GdIconButton = ({
  name,
  onPress,
  seat,
  tip,
  popup,
  expanded,
  disabled,
  flat = false,
  children,
}: {
  name: string;
  /** It opens a dialog (the help button, 9.41): `aria-haspopup`, and `aria-expanded` while it is open. */
  popup?: { open: boolean } | undefined;
  /** It shows or hides a region (the sidebar toggle): `aria-expanded`, with no popup. */
  expanded?: boolean | undefined;
  onPress: () => void;
  /** It does not press while true (a pending action elsewhere holds it). */
  disabled?: boolean | undefined;
  /** The disc's diameter: 44 for the auth theme toggle; shared 9.21's header button has a 28 px seat. */
  seat: number;
  /** A tooltip on hover and keyboard focus (the sidebar's, 9.33). */
  tip?: string | undefined;
  /** Native only: no drop shadow under the disc (9.41's help button). */
  flat?: boolean;
  children: ReactNode;
}) => {
  const look = useGdIconButtonLook();
  const target = GD_ICON_BUTTON.target;
  const disc = {
    width: seat,
    height: seat,
    alignItems: 'center',
    justifyContent: 'center',
  } as const;
  const button = (
    <GdPressable
      role="button"
      fill
      aria-label={name}
      {...(popup === undefined ? {} : { 'aria-haspopup': 'dialog', 'aria-expanded': popup.open })}
      {...(expanded === undefined ? {} : { 'aria-expanded': expanded })}
      onPress={onPress}
      {...(disabled === true ? { disabled } : {})}
      style={{ width: target, height: target, borderRadius: target / 2 }}
      contentStyle={{ borderRadius: target / 2, alignItems: 'center', justifyContent: 'center' }}
    >
      {flat ? (
        <GdFarPlate look={look} radius={seat / 2} style={disc} edge={false}>
          {children}
        </GdFarPlate>
      ) : (
        <GlassDeckSurface depth="far" radius={seat / 2} style={disc}>
          {children}
        </GlassDeckSurface>
      )}
    </GdPressable>
  );
  return tip === undefined ? button : <GdTooltip label={tip}>{button}</GdTooltip>;
};

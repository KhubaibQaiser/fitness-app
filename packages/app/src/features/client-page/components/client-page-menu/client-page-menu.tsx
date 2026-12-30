'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import { gdWebStyle } from '../../../../glass-deck/gd-web-style';
import type { MenuItem } from '../../client-page-view';

/**
 * The More menu (design 5.11, shared 9.25): near glass, a sheet on the phone and a drop from its button on
 * desktop, over a scrim (untinted on desktop) that closes it. Rows are `menuitem`s; one that cannot run says
 * why in its small line.
 */
export const ClientPageMenu = ({
  items,
  at,
  handing,
  covered,
  menuRef,
  desktop,
  onItem,
  onClose,
}: {
  items: readonly MenuItem[];
  at: { top: number; end: number } | null;
  handing: boolean;
  covered: boolean;
  menuRef: (node: unknown) => void;
  desktop: boolean;
  onItem: (item: MenuItem) => void;
  onClose: () => void;
}) => (
  <>
    <View
      className={at !== null || handing ? 'scrim on' : covered ? 'scrim cut' : 'scrim'}
      pointerEvents={at === null && !handing ? 'none' : 'auto'}
      onPress={onClose}
      aria-hidden
    />
    <View
      ref={menuRef}
      className={at === null ? 'menu' : 'menu on'}
      role="menu"
      aria-label="More actions"
      aria-hidden={at === null || undefined}
      // Desktop places it under its button; the phone's sheet ignores these (its own CSS wins under 1024).
      style={
        at === null ? undefined : gdWebStyle({ '--top': `${at.top}px`, '--end': `${at.end}px` })
      }
    >
      <GlassDeckSurface depth="near" radius={desktop ? 24 : 32} className="menu-g">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            className="mi"
            aria-disabled={item.disabled === true || undefined}
            onClick={() => onItem(item)}
          >
            {item.busy === true ? (
              <span className="spin" aria-hidden />
            ) : (
              <GdIcon name={item.icon} color="currentColor" />
            )}
            <span>
              {item.label}
              {item.small === undefined ? null : <small>{item.small}</small>}
            </span>
          </button>
        ))}
      </GlassDeckSurface>
    </View>
  </>
);

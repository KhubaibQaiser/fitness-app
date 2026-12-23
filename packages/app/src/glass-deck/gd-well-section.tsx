'use client';

import { useId, type ReactNode } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon, type GdIconName } from '@gymos/ui';
import { GD_WELL_STYLE_HREF, gdWellWebCss } from './gd-well-web-css';

/** The heading's 14 px icon: one of the shared set, or a screen's own (`glyph`) for one the set does not have (intake 5.20). */
type GdWellIcon = { icon: GdIconName; glyph?: undefined } | { icon?: undefined; glyph: ReactNode };

/**
 * A well in a pane (shared 4, 9.27): a `section` named by its heading, the 14 px icon and the 12/16 words in
 * `ink-2`, with the lines a well holds (`gd-well-web-css.ts`). `className` adds the screen's own.
 */
export const GdWellSection = ({
  icon,
  glyph,
  title,
  className,
  status,
  required = false,
  action,
  children,
}: {
  title: string;
  className?: string | undefined;
  /** Words at the heading's right (Account's Units status word, 5.10). */
  status?: ReactNode;
  /** A required answer: shared 9.11's red asterisk 3 px after the heading's word (check-in 5.5). */
  required?: boolean;
  /** A text button at the heading row's end ("Edit inputs", check-in 5.19); the row then spaces the two apart. */
  action?: ReactNode | undefined;
  children: ReactNode;
} & GdWellIcon) => {
  const id = useId();
  const heading = (
    <Text render="h3" id={id} className="wh">
      {glyph ??
        (icon === undefined ? null : <GdIcon name={icon} use="wellHeading" color="currentColor" />)}
      {title}
      {required ? (
        <Text aria-hidden className="req">
          *
        </Text>
      ) : null}
      {status}
    </Text>
  );
  return (
    <View
      render="section"
      aria-labelledby={id}
      className={className ? `gd-well ${className}` : 'gd-well'}
    >
      <style href={GD_WELL_STYLE_HREF} precedence="default">
        {gdWellWebCss()}
      </style>
      {action === undefined ? (
        heading
      ) : (
        <View className="hrow">
          {heading}
          {action}
        </View>
      )}
      {children}
    </View>
  );
};

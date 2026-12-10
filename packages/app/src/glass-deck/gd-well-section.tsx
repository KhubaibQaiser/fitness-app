'use client';

import { useId, type ReactNode } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon, type GdIconName } from '@gymos/ui';
import { GD_WELL_STYLE_HREF, gdWellWebCss } from './gd-well-web-css';

/**
 * A well in a pane (shared 4, 9.27): a `section` named by its heading, the 14 px icon and the 12/16 words in
 * `ink-2`, with the lines a well holds (`gd-well-web-css.ts`). `className` adds the screen's own.
 */
export const GdWellSection = ({
  icon,
  title,
  className,
  status,
  children,
}: {
  icon: GdIconName;
  title: string;
  className?: string;
  /** Words at the heading's right (Account's Units status word, 5.10). */
  status?: ReactNode;
  children: ReactNode;
}) => {
  const id = useId();
  return (
    <View
      render="section"
      aria-labelledby={id}
      className={className ? `gd-well ${className}` : 'gd-well'}
    >
      <style href={GD_WELL_STYLE_HREF} precedence="default">
        {gdWellWebCss()}
      </style>
      <Text render="h3" id={id} className="wh">
        <GdIcon name={icon} use="wellHeading" color="currentColor" />
        {title}
        {status}
      </Text>
      {children}
    </View>
  );
};

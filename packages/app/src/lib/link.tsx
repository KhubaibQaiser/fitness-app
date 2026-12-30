'use client';

import type { ReactElement } from 'react';
import { AppLink } from '../features/shell/app-link/app-link';

type Props = { href: string; target?: '_blank'; children: ReactElement };

/**
 * Web: the app's link (`AppLink`, Next's Link tagged with the route transition's type), a real
 * `<a href>` around the child (prefetch, keyboard, cmd- and middle-click). The child's click
 * bubbles to the anchor, so it has one navigation owner and needs no change. Native: see
 * `link.native.tsx`.
 */
export const Link = ({ href, target, children }: Props) => (
  <AppLink href={href} {...(target !== undefined ? { target } : {})}>
    {children}
  </AppLink>
);

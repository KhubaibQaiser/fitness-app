'use client';

import type { ReactNode } from 'react';
import { Link } from 'solito/link';
import { useAppRouter } from './use-app-router';

type Props = { href: string; target?: '_blank'; className?: string; children: ReactNode };

/**
 * Web: the app's link, Next's Link (Solito's on web). A plain click goes through `useAppRouter`, which tags F4's
 * route transition type from the path on show at click time, so the link reads no URL while drawing (Next
 * `link.md`, `onNavigate`; `use-pathname.md`, "Cache Components"). Next calls `onNavigate` only for a client-side
 * navigation: a modified or middle click, `target="_blank"` and external URLs keep the browser's behaviour.
 * Native: `app-link.native.tsx`.
 */
export const AppLink = ({ href, ...rest }: Props) => {
  const router = useAppRouter();
  return (
    <Link
      href={href}
      {...rest}
      onNavigate={(e) => {
        e.preventDefault();
        router.push(href);
      }}
    />
  );
};

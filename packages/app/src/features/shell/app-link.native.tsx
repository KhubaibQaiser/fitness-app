'use client';

import type { ReactNode } from 'react';
import { Link } from 'solito/link';

/** Native: Solito's Link as it is; the stack draws its own transitions. Web: `app-link.tsx`. */
export const AppLink = ({
  href,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) => <Link href={href}>{children}</Link>;

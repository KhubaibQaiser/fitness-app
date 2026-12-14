'use client';

import type { ReactNode } from 'react';
import { Link } from 'solito/link';

type Props = { href: string; target?: '_blank'; className?: string; children: ReactNode };

/**
 * Native: Solito's Link as it is; the stack draws its own transitions. `target` and `className` are web-only and
 * ignored here (a web class name; external links open through `lib/link.native.tsx`). Web: `app-link.tsx`.
 */
export const AppLink = ({ href, children }: Props) => <Link href={href}>{children}</Link>;

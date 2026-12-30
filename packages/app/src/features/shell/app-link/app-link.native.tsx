'use client';

import { Link } from 'solito/link';
import type { AppLinkProps as Props } from '../app-link-props';

/**
 * Native: Solito's Link as it is; the stack draws its own transitions. `target` and `className` are web-only and
 * ignored here (a web class name; external links open through `lib/link.native.tsx`). Web: `app-link.tsx`.
 */
export const AppLink = ({ href, children }: Props) => <Link href={href}>{children}</Link>;

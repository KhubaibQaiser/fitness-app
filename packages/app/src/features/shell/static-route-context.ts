'use client';

import { createContext } from 'react';

/**
 * The route pattern of a fallback drawn in a static shell, where the URL is not known yet ("/clients/[clientId]/plan"),
 * or null under a real route. Set by `StaticRoute`, read by `AppScreen` (ADR-0028 W4).
 */
export const StaticRouteContext = createContext<string | null>(null);

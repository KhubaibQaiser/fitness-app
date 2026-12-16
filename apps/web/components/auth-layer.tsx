'use client';

import { Suspense } from 'react';
import { AuthLayerScreen } from './auth-layer-screen';

/**
 * The auth screen, above the routes. The three public routes are one screen whose panel changes content, so
 * it stays mounted across them; and it stays through the hand-off into Today, while Today's route mounts
 * under it and its panel becomes Today's first card (auth design.md 7.9). Each public route's page draws
 * nothing of its own.
 *
 * It reads the pathname, which on a `[clientId]` route is URL data: under Suspense, that route's static shell
 * keeps the rest of the page (ADR-0028 W4). The public routes have no params, so their HTML still carries the
 * auth screen.
 */
export const AuthLayer = () => (
  <Suspense fallback={null}>
    <AuthLayerScreen />
  </Suspense>
);

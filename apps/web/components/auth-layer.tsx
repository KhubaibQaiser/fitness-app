'use client';

import { AuthScreen } from '@gymos/app/features/auth/auth-screen';
import { useAuthLayer } from './use-auth-layer';

/**
 * The auth screen, above the routes. The three public routes are one screen whose panel changes content, so
 * it stays mounted across them; and it stays through the hand-off into Today, while Today's route mounts
 * under it and its panel becomes Today's first card (auth design.md 7.9). Each public route's page draws
 * nothing of its own.
 */
export const AuthLayer = () => {
  const layer = useAuthLayer();
  return layer.route === null ? null : <AuthScreen route={layer.route} onRoute={layer.onRoute} />;
};

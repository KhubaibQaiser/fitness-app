'use client';

import { useState } from 'react';
import type { AuthBase } from './auth-copy';
import { AuthScreen } from './auth-screen';

/**
 * The auth screen where a route change would replace the whole screen (the native stack): it starts at the
 * route's content and moves between contents by itself, so the one panel stays and exchanges its content.
 */
export const AuthStandalone = ({ initial }: { initial: AuthBase }) => {
  const [route, setRoute] = useState(initial);
  return <AuthScreen route={route} onRoute={setRoute} />;
};

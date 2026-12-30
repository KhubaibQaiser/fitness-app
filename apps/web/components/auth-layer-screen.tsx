'use client';

import { AuthScreen } from '@gymos/app/features/auth/auth-screen';
import { reportWebError } from '../lib/posthog-web/posthog-web';
import { useAuthLayer } from './use-auth-layer';

/** The auth screen when the pathname calls for it (see `AuthLayer`), else nothing. */
export const AuthLayerScreen = () => {
  const layer = useAuthLayer();
  return layer.route === null ? null : (
    <div role={layer.landmark}>
      <AuthScreen route={layer.route} onRoute={layer.onRoute} onError={reportWebError} />
    </div>
  );
};

'use client';

import { GlassDeckSurface, useToastFeedback } from '@gymos/platform';
import { ToastHost } from '@gymos/ui';

export const WebToastHost = () => (
  <ToastHost surface={GlassDeckSurface} onArrive={useToastFeedback()} />
);

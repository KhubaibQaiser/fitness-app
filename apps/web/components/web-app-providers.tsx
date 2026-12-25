'use client';

import type { ReactNode } from 'react';
import { useAppRouter } from '@gymos/app/features/shell/use-app-router';
import { AppProviders } from '@gymos/app/provider';

export const WebAppProviders = ({ children }: { children: ReactNode }) => {
  const router = useAppRouter();
  return <AppProviders openPlace={router.push}>{children}</AppProviders>;
};

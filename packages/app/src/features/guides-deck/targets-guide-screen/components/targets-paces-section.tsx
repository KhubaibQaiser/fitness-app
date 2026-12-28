'use client';

import { Suspense } from 'react';
import { ClientOnly } from '../../../../components/client-only';
import { targetsPaces } from '../targets-guide-paces';
import { useTargetsOnline, useTargetsPacesRetry } from '../use-targets-paces';
import { TargetsPacesBoundary } from './targets-paces-boundary';
import { TargetsPacesFailed } from './targets-paces-failed';
import { TargetsPacesReader } from './targets-paces-reader';
import { TargetsPacesView } from './targets-paces-view';

const loading = <TargetsPacesView view={targetsPaces(undefined)} loading />;

export const TargetsPacesSection = () => {
  const retry = useTargetsPacesRetry();
  const online = useTargetsOnline();
  return (
    <ClientOnly fallback={loading}>
      <TargetsPacesBoundary retry={retry}>
        <Suspense fallback={online ? loading : <TargetsPacesFailed onRetry={() => retry()} />}>
          <TargetsPacesReader />
        </Suspense>
      </TargetsPacesBoundary>
    </ClientOnly>
  );
};

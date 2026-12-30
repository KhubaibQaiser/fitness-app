'use client';

import { onlineManager, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { publicConfigQueryOptions } from '../../../api';
import { guideHeadingId } from '../use-guide-page';
import { targetsPaces } from './targets-guide-paces';

const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const getOnline = () => onlineManager.isOnline();
const getServerOnline = () => true;

export const useTargetsOnline = () => useSyncExternalStore(subscribe, getOnline, getServerOnline);

export const useTargetsPaces = () => {
  const { data } = useSuspenseQuery(publicConfigQueryOptions());
  return targetsPaces(data.nutrition?.weeklyDeltaKg);
};

export const useTargetsPacesRetry = () => {
  const client = useQueryClient();
  return (onSuccess?: () => void) => {
    void client.query(publicConfigQueryOptions()).then(
      () => {
        onSuccess?.();
        document.getElementById(guideHeadingId('goal'))?.focus({ preventScroll: true });
      },
      () => undefined,
    );
  };
};

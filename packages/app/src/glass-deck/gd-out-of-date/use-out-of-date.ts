import { onlineManager, type UseQueryResult } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

const subscribe = (tell: () => void) => onlineManager.subscribe(tell);
const isOnlineNow = () => onlineManager.isOnline();
const isOnlineOnServer = () => true;

export const useOutOfDate = (
  query: Pick<UseQueryResult, 'isRefetchError' | 'isFetching' | 'refetch'>,
) => {
  const isOnline = useSyncExternalStore(subscribe, isOnlineNow, isOnlineOnServer);
  return {
    isShown: query.isRefetchError && isOnline,
    isTrying: query.isFetching,
    onTry: () => void query.refetch(),
  };
};

export type OutOfDate = ReturnType<typeof useOutOfDate>;

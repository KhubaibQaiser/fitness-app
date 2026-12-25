import { hashKey } from '@tanstack/react-query';
import { getSessionPresence } from './session-presence';

export type KeptPlace = { coachId: string; place: string };

const clearers = new Set<() => void>();
let session = {};

export const keptSession = (): object => session;

const keyOf = ({ coachId, place }: KeptPlace): string => hashKey([coachId, place]);

export const createKeptValues = <Values extends object>() => {
  const kept = new Map<string, Values>();
  clearers.add(() => kept.clear());
  return {
    keep: (at: KeptPlace, values: Values): void => {
      if (getSessionPresence()) kept.set(keyOf(at), values);
    },
    read: (at: KeptPlace): Values | undefined =>
      getSessionPresence() ? kept.get(keyOf(at)) : undefined,
    forget: (at: KeptPlace, values: Values): void => {
      if (kept.get(keyOf(at)) === values) kept.delete(keyOf(at));
    },
  };
};

export const clearKeptValues = (): void => {
  session = {};
  for (const clear of clearers) clear();
};

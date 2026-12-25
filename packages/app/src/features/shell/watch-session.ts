import { getSessionPresence, subscribeSessionPresence } from './session-presence';

const sessions = { ended: 0 };

subscribeSessionPresence(() => {
  if (!getSessionPresence()) sessions.ended += 1;
});

export const watchSession = (): (() => boolean) => {
  const { ended } = sessions;
  return () => sessions.ended === ended;
};

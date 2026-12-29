import { createKeptValues, type KeptPlace } from './kept-values';

export const createKeptSends = <Values extends object>() => {
  const kept = createKeptValues<Values>();
  const forgets = new WeakMap<object, () => void>();
  return {
    keep: (at: KeptPlace | undefined, values: Values, sent: object): void => {
      if (at === undefined) return;
      kept.keep(at, values);
      forgets.set(sent, () => kept.forget(at, values));
    },
    read: (at: KeptPlace | undefined): Values | undefined =>
      at === undefined ? undefined : kept.read(at),
    forget: (at: KeptPlace | undefined): void => {
      const values = at === undefined ? undefined : kept.read(at);
      if (at !== undefined && values !== undefined) kept.forget(at, values);
    },
    saved: (sent: object): void => forgets.get(sent)?.(),
  };
};

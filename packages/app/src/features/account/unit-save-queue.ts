import type { UnitPrefs } from '@gymos/contracts';
import type { AccountUnit } from './account-copy';

type Hooks = {
  /** The latest server data, or undefined before the first load. */
  read: () => UnitPrefs | undefined;
  send: (
    prefs: UnitPrefs,
    pick: { unit: AccountUnit; value: UnitPrefs[AccountUnit] },
  ) => Promise<unknown>;
  owner?: (() => string | undefined) | undefined;
  onStart: (unit: AccountUnit) => void;
  onOk: (unit: AccountUnit) => void;
  /** The save failed: the caller shows the unit's error line. The cause is rethrown to the console here. */
  onFail: (unit: AccountUnit, cause: unknown) => void;
  /** No save for this unit is still queued or in flight: the shown value can go (rolls back after a failure). */
  onIdle: (unit: AccountUnit) => void;
};

/**
 * The Account unit saves, one at a time (5.13). Each request carries only the picked unit, merged onto the
 * server data as it stands when the request is sent, so an earlier pick or a failed one never rides along.
 * A pick returns null (refused, nothing queued) while the units are off or not loaded.
 */
export const createUnitSaveQueue = (h: Hooks) => {
  let chain: Promise<void> = Promise.resolve();
  const open: Record<AccountUnit, number> = { weight: 0, height: 0, length: 0 };
  return {
    pick: <K extends AccountUnit>(
      unit: K,
      value: UnitPrefs[K],
      off: boolean,
    ): Promise<void> | null => {
      if (off || h.read() === undefined) return null;
      open[unit] += 1;
      h.onStart(unit);
      const owner = h.owner?.();
      chain = chain.then(async () => {
        try {
          if (h.owner?.() !== owner) return;
          const base = h.read();
          if (base === undefined) throw new Error('Account: unit save without loaded data');
          await h.send({ ...base, [unit]: value }, { unit, value });
          h.onOk(unit);
        } catch (cause) {
          h.onFail(unit, cause);
        } finally {
          open[unit] -= 1;
          if (open[unit] === 0) h.onIdle(unit);
        }
      });
      return chain;
    },
  };
};

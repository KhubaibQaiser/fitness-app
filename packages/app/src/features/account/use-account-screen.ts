'use client';

import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useEffect, useReducer, useState, useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';
import type { Me, UnitPrefs } from '@gymos/contracts';
import { setSolidBars, useSolidBars, useThemeMode } from '@gymos/platform';
import { gdInitials, useReducedMotion } from '@gymos/ui';
import { qk, useMe, useUpdateMe } from '../../api';
import type { FailedSave } from '../../api/failed-save';
import { useInBrowser } from '../../components/use-in-browser';
import { useLogout } from '../auth/use-logout';
import { useAppRouter } from '../shell/use-app-router';
import {
  accountRoleWords,
  accountSave,
  accountSignOutError,
  accountUnitError,
  type AccountUnit,
} from './account-copy';
import { SIGN_OUT_ALL_UNSURE } from './account-failed-saves';
import { createUnitSaveQueue } from './unit-save-queue';
import { useHasLeft } from './use-has-left';

/** "Saved" rolls away this long after the last save lands (5.13). */
const SAVED_MS = 1600;

const subscribeOnline = (cb: () => void) => onlineManager.subscribe(cb);
const online = () => onlineManager.isOnline();
const onlineOnServer = () => true;

type Errors = Partial<Record<AccountUnit, string>>;

/**
 * The Account screen's model (docs/revamp/design/account/design.md): the coach from `GET /v1/me`, the unit
 * choices that save at once with the heading's status word and an error line per row, the device's theme and
 * "Solid bars" preferences, the offline pill, sign out and the sign-out-all sheet, and the live region's words.
 */
export const useAccountScreen = (
  failedSaves: { unit?: FailedSave; signOutAll?: FailedSave } = {},
) => {
  const { width } = useWindowDimensions();
  const router = useAppRouter();
  const reduced = useReducedMotion();
  const me = useMe();
  const queryClient = useQueryClient();
  const { mutateAsync, reset } = useUpdateMe(failedSaves.unit);
  const hasLeft = useHasLeft();
  const isUnitHeard = failedSaves.unit !== undefined;
  const themeMode = useThemeMode();
  const solid = useSolidBars();
  const {
    logout,
    logoutAll,
    isPending: signingOut,
    error: signOutError,
    everywhereFailure,
  } = useLogout(failedSaves.signOutAll);

  // The server knows neither the window nor the theme: the screen draws after hydration on a hard load, and on the first commit of a client navigation.
  const mounted = useInBrowser();

  const loading = me.isPending;
  // A failed refetch keeps the last data on screen; only a first load that failed shows the note (state 3).
  const failed = !loading && me.isError && me.data === undefined;
  const data = me.data;

  // The thumb moves at once; a choice shows here until its save lands or fails (5.13).
  const [shown, setShown] = useState<Partial<UnitPrefs>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [save, dispatch] = useReducer(accountSave, { inFlight: 0, word: '' });
  useEffect(() => {
    if (save.word !== 'Saved') return undefined;
    const timer = setTimeout(() => dispatch('clear'), SAVED_MS);
    return () => clearTimeout(timer);
  }, [save.word]);

  // The count keys the live region, so the same words said twice are announced twice.
  const [said, setSaid] = useState({ text: '', n: 0 });
  const setSay = (text: string) => setSaid((was) => ({ text, n: was.n + 1 }));
  const isOnline = useSyncExternalStore(subscribeOnline, online, onlineOnServer);
  const [wasOnline, setWasOnline] = useState(isOnline);
  if (wasOnline !== isOnline) {
    setWasOnline(isOnline);
    setSay(isOnline ? 'Back online.' : 'Offline. Showing the last update.');
  }

  const units: UnitPrefs | undefined =
    data === undefined
      ? undefined
      : {
          weight: shown.weight ?? data.unitPrefs.weight,
          height: shown.height ?? data.unitPrefs.height,
          length: shown.length ?? data.unitPrefs.length,
        };

  // One queue for every unit save: in order, each carrying only its own unit (unit-save-queue.ts).
  const [queue] = useState(() =>
    createUnitSaveQueue({
      read: () => queryClient.getQueryData<Me>(qk.me)?.unitPrefs,
      send: (unitPrefs, pick) => {
        if (!isUnitHeard) return mutateAsync({ unitPrefs });
        const answer = mutateAsync(pick);
        if (hasLeft.current) reset();
        return answer;
      },
      owner: isUnitHeard ? () => queryClient.getQueryData<Me>(qk.me)?.userId : undefined,
      onStart: () => dispatch('start'),
      onOk: (unit) => {
        dispatch('ok');
        setErrors((x) => ({ ...x, [unit]: undefined }));
        setSay('Saved.');
      },
      onFail: (unit, e) => {
        // Handled on purpose: the thumb goes back and the row says what to do (5.13); the cause goes to the console.
        console.error('Account: unit save failed', { unit, cause: e });
        dispatch('fail');
        setErrors((x) => ({ ...x, [unit]: accountUnitError(unit) }));
        setSay(accountUnitError(unit));
      },
      onIdle: (unit) => setShown((s) => ({ ...s, [unit]: undefined })),
    }),
  );
  const unitsOff = loading || failed || !isOnline;

  const choose = (unit: AccountUnit, value: string) => {
    if (units === undefined || units[unit] === value) return;
    if (queue.pick(unit, value as UnitPrefs[typeof unit], unitsOff) === null) return;
    setErrors((e) => ({ ...e, [unit]: undefined }));
    setShown((s) => ({ ...s, [unit]: value as UnitPrefs[typeof unit] }));
  };

  const [sheetOpen, setSheetOpen] = useState(false);

  return {
    mounted,
    desktop: width >= 1024,
    narrow: width < 375,
    tiny: width < 360,
    reduced,
    loading,
    failed,
    retry: () => void me.refetch(),
    who:
      data === undefined
        ? undefined
        : {
            name: data.name,
            initials: gdInitials(data.name),
            email: data.email ?? '',
            org: data.orgName,
            roles: accountRoleWords(data.roles),
          },
    units,
    unitsOff,
    choose,
    errors,
    saveWord: save.word,
    appearance: themeMode.preference,
    setAppearance: (p: string) => {
      const next = p === 'light' || p === 'dark' ? p : 'system';
      themeMode.setMode(next);
      setSay(`Appearance: ${next === 'system' ? 'System' : next === 'light' ? 'Light' : 'Dark'}.`);
    },
    surfaces: solid ? 'solid' : 'glass',
    setSurfaces: (s: string) => {
      setSolidBars(s === 'solid');
      setSay(`Surfaces: ${s === 'solid' ? 'Solid' : 'Glass'}.`);
    },
    offline: !isOnline,
    signingOut,
    signOutError: accountSignOutError(signOutError),
    signOutAllFailure:
      everywhereFailure === null
        ? undefined
        : {
            words: everywhereFailure.isUnsure
              ? SIGN_OUT_ALL_UNSURE
              : accountSignOutError(signOutError),
            isUnsure: everywhereFailure.isUnsure,
            attempt: 1,
          },
    openMeals: () => router.push('/settings/meal-planner'),
    signOut: () => void logout(),
    sheetOpen,
    openSheet: () => setSheetOpen(true),
    closeSheet: () => setSheetOpen(false),
    signOutAll: () => void logoutAll(),
    say: said.text,
    sayCount: said.n,
    announce: (words: string) => setSay(words),
  };
};

export type AccountModel = ReturnType<typeof useAccountScreen>;

export type AccountDeviceModel = Pick<
  AccountModel,
  | 'desktop'
  | 'narrow'
  | 'tiny'
  | 'appearance'
  | 'setAppearance'
  | 'surfaces'
  | 'setSurfaces'
  | 'announce'
>;

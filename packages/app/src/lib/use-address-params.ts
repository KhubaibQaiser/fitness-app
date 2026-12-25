'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'solito/navigation';
import { addressHref, addressRead, type AddressMove, type AddressSpec } from './address-params';
import { onLeaving } from './leaving';

export type AddressParams<T> = {
  value: T;
  set: (patch: Partial<T>) => void;
  href: (pathname: string, patch?: Partial<T>) => string;
};

export const useAddressParams = <T extends Record<keyof T, string>>(
  spec: AddressSpec<T>,
  entryState: () => Record<string, unknown> | null = () => null,
  keepsChoices: (move: AddressMove) => boolean = () => false,
): AddressParams<T> => {
  const pathname = usePathname();
  const params = useSearchParams();
  const search = params?.toString() ?? '';
  const [value, setValue] = useState<T>(() => addressRead(spec, (key) => params?.get(key) ?? null));
  const wasHidden = useRef(false);
  const written = useRef<T | null>(null);
  const from = useRef('');
  const headed = useRef<string | null>(null);

  useLayoutEffect(() => {
    const forget = onLeaving((to) => {
      headed.current = to?.split('?')[0] ?? null;
    });
    return () => {
      forget();
      headed.current = null;
      wasHidden.current = true;
    };
  }, []);
  useLayoutEffect(() => {
    const { location, history } = window;
    const shown = new URLSearchParams(location.search);
    const follow = () => setValue(addressRead(spec, (key) => shown.get(key)));
    const move: AddressMove = {
      from: from.current,
      to: location.pathname,
      pushed: headed.current === location.pathname,
      bare: !Object.keys(spec).some((key) => shown.has(key)),
    };
    if (move.from !== move.to) headed.current = null;
    from.current = location.pathname;
    if (wasHidden.current) {
      wasHidden.current = false;
      follow();
      return;
    }
    const chosen = written.current !== value;
    written.current = value;
    const href = addressHref(spec, location.pathname, location.search, value);
    if (href === `${location.pathname}${location.search}`) return;
    if (chosen || keepsChoices(move)) history.replaceState(entryState(), '', href);
    else follow();
  }, [value, pathname, search]);

  return {
    value,
    set: (patch) => setValue((now) => ({ ...now, ...patch })),
    href: (to, patch) => addressHref(spec, to, '', { ...value, ...patch }),
  };
};

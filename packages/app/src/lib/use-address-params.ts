'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'solito/navigation';
import { addressHref, addressRead, type AddressSpec } from './address-params';

export type AddressParams<T> = {
  value: T;
  set: (patch: Partial<T>) => void;
  href: (pathname: string, patch?: Partial<T>) => string;
};

export const useAddressParams = <T extends Record<keyof T, string>>(
  spec: AddressSpec<T>,
  entryState: () => Record<string, unknown> | null = () => null,
): AddressParams<T> => {
  const pathname = usePathname();
  const params = useSearchParams();
  const search = params?.toString() ?? '';
  const [value, setValue] = useState<T>(() => addressRead(spec, (key) => params?.get(key) ?? null));
  const wasHidden = useRef(false);

  useLayoutEffect(
    () => () => {
      wasHidden.current = true;
    },
    [],
  );
  useLayoutEffect(() => {
    const { location, history } = window;
    if (wasHidden.current) {
      wasHidden.current = false;
      const shown = new URLSearchParams(location.search);
      setValue(addressRead(spec, (key) => shown.get(key)));
      return;
    }
    const href = addressHref(spec, location.pathname, location.search, value);
    if (href !== `${location.pathname}${location.search}`)
      history.replaceState(entryState(), '', href);
  }, [value, pathname, search]);

  return {
    value,
    set: (patch) => setValue((now) => ({ ...now, ...patch })),
    href: (to, patch) => addressHref(spec, to, '', { ...value, ...patch }),
  };
};

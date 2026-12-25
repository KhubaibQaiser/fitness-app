'use client';

import { useMemo } from 'react';
import { useRoute } from 'solito/build/params/use-route';
import { useNavigation } from 'solito/build/router/use-navigation';
import { addressRead, addressWrite, type AddressMove, type AddressSpec } from './address-params';

export type AddressParams<T> = {
  value: T;
  set: (patch: Partial<T>) => void;
  href: (pathname: string, patch?: Partial<T>) => string;
};

type Route = { params?: Readonly<Record<string, unknown>> };
type Navigation = { setParams: (params: Record<string, string | undefined>) => void };

export const useAddressParams = <T extends Record<keyof T, string>>(
  spec: AddressSpec<T>,
  _entryState?: () => Record<string, unknown> | null,
  _keepsChoices?: (move: AddressMove) => boolean,
): AddressParams<T> => {
  const params = (useRoute() as Route | undefined)?.params;
  const navigation = useNavigation() as Navigation;
  const value = useMemo(
    () =>
      addressRead(spec, (key) => {
        const text = params?.[key];
        return typeof text === 'string' ? text : null;
      }),
    [spec, params],
  );
  return {
    value,
    set: (patch) => navigation.setParams(addressWrite(spec, patch)),
    href: (pathname) => pathname,
  };
};

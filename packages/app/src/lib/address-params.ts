export type AddressParam<V extends string> = {
  fallback: V;
  read: (text: string) => V | undefined;
};

export type AddressSpec<T extends Record<keyof T, string>> = {
  readonly [K in keyof T]: AddressParam<T[K]>;
};

export type AddressMove = { from: string; to: string; pushed: boolean; bare: boolean };

export const addressPick = <F extends string, O extends string>(
  fallback: F,
  others: readonly O[],
): AddressParam<F | O> => ({
  fallback,
  read: (text) => others.find((option) => option === text),
});

export const addressText = (max: number): AddressParam<string> => ({
  fallback: '',
  read: (text) => text.trim().slice(0, max),
});

const keysOf = <T extends Record<keyof T, string>>(spec: AddressSpec<T>) =>
  Object.keys(spec) as (keyof T & string)[];

export const addressRead = <T extends Record<keyof T, string>>(
  spec: AddressSpec<T>,
  get: (key: string) => string | null,
): T => {
  const values: Partial<T> = {};
  for (const key of keysOf(spec))
    values[key] = spec[key].read(get(key) ?? '') ?? spec[key].fallback;
  return values as T;
};

export const addressWrite = <T extends Record<keyof T, string>>(
  spec: AddressSpec<T>,
  values: Partial<T>,
): Record<string, string | undefined> =>
  Object.fromEntries(
    keysOf(spec)
      .filter((key) => key in values)
      .map((key) => [key, values[key] === spec[key].fallback ? undefined : values[key]]),
  );

export const addressHref = <T extends Record<keyof T, string>>(
  spec: AddressSpec<T>,
  pathname: string,
  search: string,
  values: T,
): string => {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(addressWrite(spec, values))) {
    params.delete(key);
    if (value !== undefined) params.append(key, value);
  }
  const query = params.toString();
  return query === '' ? pathname : `${pathname}?${query}`;
};

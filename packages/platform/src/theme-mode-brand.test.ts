import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  BRAND_READ_TIMEOUT_MS,
  parseTenantBrand,
  storedTenantBrand,
  TENANT_BRAND_STORAGE_KEY,
  TENANT_BRAND_STYLE_ID,
  tenantBrandCssFromKeys,
} from '@gymos/ui/tenant-brand';
import { brandBootstrapScript } from './theme-mode';

const GREEN = storedTenantBrand(parseTenantBrand({ colors: { primary: '#16A34A' } }));

/** Runs the head script's brand step against a stand-in page: its path, its stored brand, and what it does. */
const bootstrap = (path: string, stored: string | null | Error) => {
  const attributes = new Map<string, string>();
  const appended: { id: string; textContent: string }[] = [];
  const writes: string[] = [];
  const timers: { run: () => void; ms: number }[] = [];
  const logged: string[] = [];
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      hasAttribute: (name: string) => attributes.has(name),
      removeAttribute: (name: string) => attributes.delete(name),
    },
    createElement: () => ({ id: '', textContent: '' }),
    head: { appendChild: (el: { id: string; textContent: string }) => appended.push(el) },
  };
  const localStorage = {
    getItem: (key: string) => {
      if (stored instanceof Error) throw stored;
      return key === TENANT_BRAND_STORAGE_KEY ? stored : null;
    },
    setItem: (key: string) => writes.push(key),
    removeItem: (key: string) => writes.push(key),
  };
  runInNewContext(brandBootstrapScript(), {
    document,
    localStorage,
    location: { pathname: path },
    setTimeout: (run: () => void, ms: number) => timers.push({ run, ms }),
    console: { error: (line: string) => logged.push(line) },
  });
  return {
    attributes: Object.fromEntries(attributes),
    appended,
    writes,
    timers,
    logged,
    /** What is on <html> once the timers have run: the read never answered. */
    afterTimers: () => {
      for (const t of timers) t.run();
      return Object.fromEntries(attributes);
    },
  };
};

describe('the head script brand step (ADR-0028 W4b)', () => {
  it.each(['/', '/clients', '/clients/abc', '/settings'])(
    'puts the stored brand on app route %s before paint',
    (path) => {
      const run = bootstrap(path, JSON.stringify(GREEN));
      expect(run.appended).toEqual([
        { id: TENANT_BRAND_STYLE_ID, textContent: tenantBrandCssFromKeys(GREEN) },
      ]);
      expect(run.attributes).toEqual({ 'data-tenant-brand': '' });
    },
  );

  it.each(['/', '/clients/abc'])(
    'covers app route %s with the splash when nothing is stored',
    (path) => {
      const run = bootstrap(path, null);
      expect(run.appended).toEqual([]);
      expect(run.attributes).toEqual({ 'data-brand-pending': '' });
    },
  );

  it.each(['/login', '/signup', '/forgot-password', '/login/'])(
    'shows the GymOS default on public page %s, stored brand or not (O361)',
    (path) => {
      const stored = bootstrap(path, JSON.stringify(GREEN));
      // The style is there for a sign-in that moves on to the app, but nothing turns it on here.
      expect(stored.appended).toHaveLength(1);
      expect(stored.attributes).toEqual({});
      expect(bootstrap(path, null).attributes).toEqual({});
    },
  );

  it.each([
    ['not JSON', '{'],
    ['a string', '"#16A34A"'],
    ['one mode missing', JSON.stringify({ light: GREEN.light })],
    ['a value that is not #RRGGBB', JSON.stringify({ ...GREEN, dark: { actionBg: 'red' } })],
    [
      'a key that would break out of the rule',
      JSON.stringify({ ...GREEN, dark: { 'x}body{display:none': '#000000' } }),
    ],
    [
      'a value that would break out of the rule',
      JSON.stringify({ ...GREEN, light: { actionBg: '#000000}*{' } }),
    ],
  ])('treats a stored value that is %s as nothing stored', (_, value) => {
    const run = bootstrap('/', value);
    expect(run.appended).toEqual([]);
    expect(run.attributes).toEqual({ 'data-brand-pending': '' });
  });

  it('shows the splash on an app route when storage cannot be read', () => {
    const run = bootstrap('/', new Error('SecurityError'));
    expect(run.attributes).toEqual({ 'data-brand-pending': '' });
    expect(bootstrap('/login', new Error('SecurityError')).attributes).toEqual({});
  });

  it('writes nothing to storage', () => {
    for (const stored of [JSON.stringify(GREEN), null, '{'])
      expect(bootstrap('/', stored).writes).toEqual([]);
  });

  // Blocker fix (PR 468 review): a hung or offline read, chunks that fail to load, or a root error that unmounts
  // TenantBrandSync must not leave the splash up. The script lifts it at native's BRAND_READ_TIMEOUT_MS.
  it('lifts the splash within the cap when the read never answers, logging once and storing nothing', () => {
    const run = bootstrap('/', null);
    expect(run.attributes).toEqual({ 'data-brand-pending': '' });
    expect(run.timers.map((t) => t.ms)).toEqual([BRAND_READ_TIMEOUT_MS]);
    expect(BRAND_READ_TIMEOUT_MS).toBe(2000);
    expect(run.afterTimers()).toEqual({ 'data-brand-capped': '' });
    expect(run.logged).toEqual([
      `Tenant brand (web): no brand within ${BRAND_READ_TIMEOUT_MS} ms; showing the GymOS default, nothing stored`,
    ]);
    expect(run.writes).toEqual([]);
  });

  it('logs nothing at the cap when the brand is already on the page', () => {
    const run = bootstrap('/', JSON.stringify(GREEN));
    expect(run.afterTimers()).toEqual({ 'data-tenant-brand': '', 'data-brand-capped': '' });
    expect(run.logged).toEqual([]);
  });

  it('lifts the splash at the cap when storage cannot be read', () => {
    const run = bootstrap('/', new Error('SecurityError'));
    expect(run.afterTimers()).toEqual({ 'data-brand-capped': '' });
    expect(run.logged).toHaveLength(1);
  });
});

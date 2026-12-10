import { describe, expect, it, vi } from 'vitest';

const jar = vi.hoisted(() => ({ names: [] as string[] }));
vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ has: (name: string) => jar.names.includes(name) }),
}));

const { hasSession } = await import('./has-session');

// S12: the 404 is signed in (inside the shell) only with the session cookie the sign-in proxy checks;
// an address the proxy lets through without one (an image path) gets the signed-out 404 (inbox design.md 5.13).
describe('hasSession', () => {
  it('is true with the refresh cookie the proxy checks', async () => {
    jar.names = ['gymos_refresh'];
    expect(await hasSession()).toBe(true);
  });
  it('is false without it, the access cookie alone included', async () => {
    jar.names = ['gymos_access'];
    expect(await hasSession()).toBe(false);
  });
});

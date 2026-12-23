import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { signOut, type SignOutDeps } from './sign-out';

const deps = () =>
  ({
    clearLocal: vi.fn(),
    markSignedOut: vi.fn(),
    broadcast: vi.fn(),
    navigate: vi.fn(),
    noteUnconfirmed: vi.fn(),
  }) satisfies SignOutDeps;
const failure = (status: number) => new ApiError(status, 'X', 'x');
// A thrown non-Error is one of the cases under test.
// eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
const rejects = (e: unknown) => () => Promise.reject(e);

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => undefined));
afterEach(() => vi.restoreAllMocks());

describe('sign out (this device)', () => {
  it('clears, tells the other tabs and goes to sign in on success, with no notice', async () => {
    const d = deps();
    expect(await signOut(() => Promise.resolve(), false, d)).toBeNull();
    expect(d.clearLocal).toHaveBeenCalledOnce();
    expect(d.broadcast).toHaveBeenCalledOnce();
    expect(d.navigate).toHaveBeenCalledWith('/login', undefined);
    expect(d.noteUnconfirmed).not.toHaveBeenCalled();
    // The API cleared the hint with the session cookies.
    expect(d.markSignedOut).not.toHaveBeenCalled();
  });

  it.each([failure(503), new TypeError('offline')])(
    'still signs this device out when the server call fails: marks it signed out, goes to /login, leaves the notice',
    async (cause) => {
      const d = deps();
      expect(await signOut(rejects(cause), false, d)).toBeNull();
      expect(d.clearLocal).toHaveBeenCalledOnce();
      expect(d.markSignedOut).toHaveBeenCalledOnce();
      expect(d.broadcast).toHaveBeenCalledOnce();
      // Not the old GET /signed-out: no route clears cookies any more (ADR-0029 Z5).
      expect(d.navigate).toHaveBeenCalledWith('/login', 'sign-out-unconfirmed');
      expect(d.noteUnconfirmed).toHaveBeenCalledOnce();
      expect(console.error).toHaveBeenCalled();
    },
  );

  it('treats a 401 as already signed out: cleared, no notice', async () => {
    const d = deps();
    expect(await signOut(rejects(failure(401)), false, d)).toBeNull();
    expect(d.clearLocal).toHaveBeenCalledOnce();
    expect(d.markSignedOut).not.toHaveBeenCalled();
    expect(d.navigate).toHaveBeenCalledWith('/login', undefined);
    expect(d.noteUnconfirmed).not.toHaveBeenCalled();
  });
});

describe('sign out everywhere', () => {
  it('clears and goes to sign in on success', async () => {
    const d = deps();
    expect(await signOut(() => Promise.resolve(), true, d)).toBeNull();
    expect(d.clearLocal).toHaveBeenCalledOnce();
    expect(d.navigate).toHaveBeenCalledWith('/login', undefined);
  });

  it.each([failure(500), new TypeError('offline')])(
    'on failure clears nothing, navigates nowhere and returns the error',
    async (cause) => {
      const d = deps();
      expect(await signOut(rejects(cause), true, d)).toBe(cause);
      expect(d.clearLocal).not.toHaveBeenCalled();
      expect(d.markSignedOut).not.toHaveBeenCalled();
      expect(d.broadcast).not.toHaveBeenCalled();
      expect(d.navigate).not.toHaveBeenCalled();
      expect(d.noteUnconfirmed).not.toHaveBeenCalled();
    },
  );

  it('wraps a thrown non-error so the caller still gets an Error', async () => {
    expect(await signOut(rejects('boom'), true, deps())).toBeInstanceOf(Error);
  });

  it('treats a 401 as signed out locally', async () => {
    const d = deps();
    expect(await signOut(rejects(failure(401)), true, d)).toBeNull();
    expect(d.clearLocal).toHaveBeenCalledOnce();
    expect(d.navigate).toHaveBeenCalledWith('/login', undefined);
  });
});

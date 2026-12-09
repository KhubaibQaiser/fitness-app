import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from './fake-react-test-runtime';

const mocks = vi.hoisted(() => ({ release: vi.fn(), claim: vi.fn() }));

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('./gd-inert', () => ({ gdInertClaim: mocks.claim }));
class FakeHost {
  readonly fake = true;
}
vi.stubGlobal('HTMLElement', FakeHost);
vi.stubGlobal('document', { body: { fake: 'body' } });

beforeEach(() => {
  resetRuntime();
  mocks.release.mockReset();
  mocks.claim.mockReset();
  mocks.claim.mockReturnValue(mocks.release);
});

const setup = async () => {
  const { useGdSheetInert } = await import('./use-gd-sheet-inert');
  const host = new FakeHost();
  const at = (open: boolean) => {
    const ref = render(() => useGdSheetInert(open));
    commit();
    return ref;
  };
  return { host, at };
};

describe('the web sheet holds the page inert only while it is open (9.6)', () => {
  it('claims once the sheet is open and its element exists', async () => {
    const { host, at } = await setup();
    at(true)(host as never);
    at(true);
    expect(mocks.claim).toHaveBeenCalledTimes(1);
    expect(mocks.claim.mock.calls[0]?.[0]).toBe(host);
    expect(mocks.claim.mock.calls[0]?.[1]).toEqual({ fake: 'body' });
  });
  it('lets go the moment it closes, while it is still on screen leaving, so focus can go back to what opened it', async () => {
    const { host, at } = await setup();
    at(true)(host as never);
    at(true);
    at(false);
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });
  it('lets go when it unmounts while open, and claims again on a second opening', async () => {
    const { host, at } = await setup();
    at(true)(host as never);
    at(true);
    unmount();
    expect(mocks.release).toHaveBeenCalledTimes(1);
    resetRuntime();
    at(true)(host as never);
    at(true);
    expect(mocks.claim).toHaveBeenCalledTimes(2);
  });
});

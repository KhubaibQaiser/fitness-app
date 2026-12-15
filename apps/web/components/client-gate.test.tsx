// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@gymos/contracts';
import type * as GateModule from './client-gate';

/**
 * ADR-0028 O365: an id the API does not know, that is not the coach's, or that is malformed, shows the coach 404 in
 * place of the screen. A dropped connection, a 5xx or a 403 keeps the screen and its own retry state.
 */

vi.mock('@gymos/app/features/not-found/not-found-deck-screen', () => ({
  NotFoundDeckScreen: ({ placement }: { placement?: string }) => (
    <p data-placement={placement ?? 'window'}>NOT FOUND</p>
  ),
}));

let gate: typeof GateModule;
let root: Root | undefined;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  gate = await import('./client-gate');
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

const invalid = (errors: { pointer: string; detail: string }[], detail = 'x') =>
  Promise.reject(
    new ApiError(422, 'VALIDATION_FAILED', 'Invalid', detail, undefined, undefined, errors),
  );
const gone = () => Promise.reject(new ApiError(404, 'NOT_FOUND', 'Not found'));
const fine = () => Promise.resolve({} as never);

/** Draws the gate around a screen, lets the reads settle, and returns the page's text and the two reads. */
const draw = async (
  clientAnswer: () => Promise<never>,
  checkInId?: string,
  checkInAnswer: () => Promise<never> = fine,
  placement?: 'panel',
) => {
  const client = vi.spyOn(api.clients, 'detail').mockImplementation(clientAnswer);
  const checkIn = vi.spyOn(api.checkIns, 'get').mockImplementation(checkInAnswer);
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const r = root;
  act(() => {
    r.render(
      <QueryClientProvider client={queries}>
        <gate.ClientGate
          clientId="c1"
          {...(checkInId === undefined ? {} : { checkInId })}
          {...(placement === undefined ? {} : { placement })}
        >
          <p>SCREEN</p>
        </gate.ClientGate>
      </QueryClientProvider>,
    );
  });
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
  return { text: document.body.textContent, client, checkIn };
};

describe('the client gate', () => {
  it('draws the 404 in place of the screen for an API 404 on the client', async () => {
    const { text, client } = await draw(gone);
    expect(client).toHaveBeenCalledWith('c1');
    expect(text).toBe('NOT FOUND');
  });

  it('places the 404 for the whole window by default, and for the panel when told', async () => {
    await draw(gone);
    expect(document.querySelector('[data-placement]')?.getAttribute('data-placement')).toBe(
      'window',
    );
  });

  it('passes placement="panel" straight to the 404', async () => {
    await draw(gone, undefined, fine, 'panel');
    expect(document.querySelector('[data-placement]')?.getAttribute('data-placement')).toBe(
      'panel',
    );
  });

  it('draws the 404 for a malformed client id (422 with a #/clientId pointer)', async () => {
    const { text } = await draw(() => invalid([{ pointer: '#/clientId', detail: 'Invalid UUID' }]));
    expect(text).toBe('NOT FOUND');
  });

  it('draws the 404 when the clientId pointer is one of several failures', async () => {
    const { text } = await draw(() =>
      invalid([
        { pointer: '#/name', detail: 'Required' },
        { pointer: '#/clientId', detail: 'Invalid UUID' },
      ]),
    );
    expect(text).toBe('NOT FOUND');
  });

  it('draws the 404 for an unknown saved check-in on a real client', async () => {
    const { text, checkIn } = await draw(fine, 'k1', gone);
    expect(checkIn).toHaveBeenCalledWith('k1');
    expect(text).toBe('NOT FOUND');
  });

  it('draws the 404 for a malformed check-in id (422 with a #/id pointer)', async () => {
    const { text } = await draw(fine, 'k1', () =>
      invalid([{ pointer: '#/id', detail: 'Invalid UUID' }]),
    );
    expect(text).toBe('NOT FOUND');
  });

  it.each([
    ['a dropped connection', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a server error', () => Promise.reject(new ApiError(500, 'INTERNAL', 'Server error'))],
    [
      'a 403 COACH_REQUIRED',
      () => Promise.reject(new ApiError(403, 'COACH_REQUIRED', 'Coach needed')),
    ],
    // Only a pointer at the id counts, never the detail text.
    ['another 422', () => invalid([{ pointer: '#/name', detail: 'Required' }])],
    [
      'a 422 with no errors member',
      () => Promise.reject(new ApiError(422, 'VALIDATION_FAILED', 'Invalid', 'x')),
    ],
    [
      'a 422 whose detail text names the id but has no errors',
      () => invalid([], 'clientId: Invalid UUID'),
    ],
    [
      'a 422 pointing at the check-in id on the client read',
      () => invalid([{ pointer: '#/id', detail: 'x' }]),
    ],
  ])('keeps the screen for %s', async (_name, answer) => {
    const { text } = await draw(answer);
    expect(text).toBe('SCREEN');
  });

  it('asks for no check-in when the address has none', async () => {
    const { text, checkIn } = await draw(fine);
    expect(text).toBe('SCREEN');
    expect(checkIn).not.toHaveBeenCalled();
  });
});

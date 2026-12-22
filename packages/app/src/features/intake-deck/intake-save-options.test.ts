import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type IntakeDraftInput } from '@gymos/contracts';
import { intakeSaveOptions } from './intake-save-options';

/** Holds each request until the test answers it, and records what was sent, in order. */
const heldFetch = () => {
  const sent: string[] = [];
  const answers: ((status: number, id?: string) => void)[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: { method?: string; body: string }) => {
      const { step } = JSON.parse(init.body) as IntakeDraftInput;
      sent.push(`${init.method ?? 'GET'} ${url} step ${step}`);
      return new Promise<Response>((resolve) => {
        answers.push((status, id = 'd1') =>
          resolve(new Response(JSON.stringify({ id, status, code: 'X', title: 'x' }), { status })),
        );
      });
    }),
  );
  configureApiClient({ baseUrl: '', getAccessToken: () => null });
  const answer = async (n: number, status: number, id?: string) => {
    await vi.waitFor(() => expect(answers.length).toBeGreaterThan(n));
    answers[n]?.(status, id);
  };
  return { sent, answer };
};

const saver = (id: string | null) => {
  const queryClient = new QueryClient();
  const draftId = { current: id };
  const options = intakeSaveOptions(queryClient, draftId, 'intake-1');
  const save = (step: number) =>
    queryClient.getMutationCache().build(queryClient, options).execute({ step, data: {} });
  return { draftId, save };
};

describe('saving the intake draft', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('never overlaps: a save made during the create waits, then updates the created draft', async () => {
    const { sent, answer } = heldFetch();
    const { save } = saver(null);
    const first = save(1);
    const second = save(2);
    const third = save(3);
    await vi.waitFor(() => expect(sent).toEqual(['POST /v1/intake-drafts step 1']));
    await answer(0, 201);
    await first;
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    await answer(1, 200);
    await second;
    await answer(2, 200);
    await third;
    expect(sent).toEqual([
      'POST /v1/intake-drafts step 1',
      'PUT /v1/intake-drafts/d1 step 2',
      'PUT /v1/intake-drafts/d1 step 3',
    ]);
  });

  it('goes on after a failure: the next save still runs', async () => {
    const { sent, answer } = heldFetch();
    const { save } = saver('d1');
    const failed = expect(save(1)).rejects.toMatchObject({ status: 500 });
    const next = save(2);
    await answer(0, 500);
    await failed;
    await answer(1, 200);
    await next;
    expect(sent).toHaveLength(2);
  });

  it('a draft gone while it is on screen fails that save, and the next one makes a new draft', async () => {
    const { sent, answer } = heldFetch();
    const { save, draftId } = saver('gone');
    const failed = expect(save(2)).rejects.toMatchObject({ status: 404 });
    await answer(0, 404);
    await failed;
    const again = save(2);
    await answer(1, 201, 'd2');
    await again;
    expect(sent).toEqual(['PUT /v1/intake-drafts/gone step 2', 'POST /v1/intake-drafts step 2']);
    expect(draftId.current).toBe('d2');
  });

  it('tries at once when offline, so the coach sees "Not saved" and not an endless "Saving"', () => {
    expect(intakeSaveOptions(new QueryClient(), { current: null }, 's').networkMode).toBe('always');
  });
});

import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type IntakeDraftInput } from '@gymos/contracts';
import { intakeSavedDraft, intakeSaveOptions } from './intake-save-options';

const heldFetch = () => {
  const sent: string[] = [];
  const answers: ((status: number, id?: string) => void)[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: { method?: string; body?: string }) => {
      const input = init.body === undefined ? null : (JSON.parse(init.body) as IntakeDraftInput);
      sent.push(`${init.method ?? 'GET'} ${url}${input === null ? '' : ` step ${input.step}`}`);
      return new Promise<Response>((resolve) => {
        answers.push((status, id = 'd1') =>
          resolve(
            new Response(
              JSON.stringify({ id, status, code: status === 404 ? 'NOT_FOUND' : 'X', title: 'x' }),
              { status },
            ),
          ),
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
  const coach = { isSame: true };
  const queryClient = new QueryClient();
  const draft = intakeSavedDraft(id);
  const options = intakeSaveOptions(queryClient, draft, 'intake-1', () => coach.isSame);
  const save = (step: number) =>
    queryClient
      .getMutationCache()
      .build(queryClient, options)
      .execute({
        input: { step, data: {} },
        signal: new AbortController().signal,
      });
  return { draft, save, coach };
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

  it('a draft that is gone gets no more saves, and no new draft is made of it', async () => {
    const { sent, answer } = heldFetch();
    const { save, draft } = saver('d1');
    const failed = expect(save(2)).rejects.toMatchObject({ status: 404 });
    const queued = expect(save(3)).rejects.toThrow('the draft is gone');
    await answer(0, 404);
    await answer(1, 404);
    await failed;
    await queued;
    expect(draft.gone).toBe(true);
    expect(sent).toEqual(['PUT /v1/intake-drafts/d1 step 2', 'GET /v1/clients/d1']);
  });

  it('sends nothing when the signed-in coach is not the one who began the visit', async () => {
    const { sent } = heldFetch();
    const { save, coach } = saver('d1');
    coach.isSame = false;
    await expect(save(2)).rejects.toThrow('Intake draft not sent');
    expect(sent).toEqual([]);
  });

  it('sends no follow-up update when the signed-in coach changed during the create', async () => {
    const { sent, answer } = heldFetch();
    const { save, coach } = saver(null);
    const lost = expect(save(1)).rejects.toMatchObject({ status: 502 });
    await answer(0, 502);
    await lost;
    const again = expect(save(2)).rejects.toThrow('Intake draft not sent');
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    coach.isSame = false;
    await answer(1, 201);
    await again;
    expect(sent.map((s) => s.split(' ')[0])).toEqual(['POST', 'POST']);
  });

  it('a create the server refused is not repeated under its key', async () => {
    const { answer } = heldFetch();
    const { save, draft } = saver(null);
    const refused = expect(save(1)).rejects.toMatchObject({ status: 422 });
    await answer(0, 422);
    await refused;
    expect(draft.unanswered).toBeNull();
  });

  it('a create with no answer keeps its key and first body for the next try', async () => {
    const { sent, answer } = heldFetch();
    const { save, draft } = saver(null);
    const lost = expect(save(1)).rejects.toMatchObject({ status: 502 });
    await answer(0, 502);
    await lost;
    const first = draft.unanswered;
    expect(first?.input.step).toBe(1);
    const again = save(2);
    await answer(1, 201);
    await answer(2, 200);
    await again;
    expect(sent).toEqual([
      'POST /v1/intake-drafts step 1',
      'POST /v1/intake-drafts step 1',
      'PUT /v1/intake-drafts/d1 step 2',
    ]);
    const keys = vi
      .mocked(fetch)
      .mock.calls.map(([, init]) => new Headers(init?.headers).get('idempotency-key'));
    expect(keys).toEqual([first?.idempotencyKey, first?.idempotencyKey, null]);
  });

  it.each([408, 429])(
    'a create with no answer keeps its key when the next try is turned away with %i',
    async (status) => {
      const { sent, answer } = heldFetch();
      const { save, draft } = saver(null);
      const lost = expect(save(1)).rejects.toMatchObject({ status: 502 });
      await answer(0, 502);
      await lost;
      const first = draft.unanswered;
      const turnedAway = expect(save(1)).rejects.toMatchObject({ status });
      await answer(1, status);
      await turnedAway;
      expect(draft.unanswered).toBe(first);
      const again = save(1);
      await answer(2, 201);
      await again;
      expect(sent).toEqual(Array(3).fill('POST /v1/intake-drafts step 1'));
      const keys = vi
        .mocked(fetch)
        .mock.calls.map(([, init]) => new Headers(init?.headers).get('idempotency-key'));
      expect(keys).toEqual(Array(3).fill(first?.idempotencyKey));
    },
  );

  it('tries at once when offline, so the coach sees "Not saved" and not an endless "Saving"', () => {
    const options = intakeSaveOptions(new QueryClient(), intakeSavedDraft(null), 's', () => true);
    expect(options.networkMode).toBe('always');
  });
});

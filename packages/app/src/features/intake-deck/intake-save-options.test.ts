import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type IntakeDraft, type IntakeDraftInput } from '@gymos/contracts';
import { intakeDiscardOptions, intakeSavedDraft, intakeSaveOptions } from './intake-save-options';

const heldFetch = () => {
  const sent: string[] = [];
  const answers: ((status: number, id?: string) => void)[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: { method?: string; body?: string }) => {
      let step = '';
      if (init.body !== undefined) {
        const input: unknown = JSON.parse(init.body);
        if (input === null || typeof input !== 'object' || !('step' in input))
          throw new Error('Expected an intake draft step');
        if (typeof input.step !== 'number') throw new Error('Expected a numeric intake draft step');
        step = ` step ${input.step}`;
      }
      sent.push(`${init.method ?? 'GET'} ${url}${step}`);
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
    const failed = expect(save(2)).rejects.toThrow('the draft is gone');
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

describe('a draft that was saved, but whose answer was lost', () => {
  afterEach(() => vi.unstubAllGlobals());

  const NAMED: IntakeDraftInput = {
    step: 1,
    data: { client: { name: 'Sara', sex: 'F' }, vitals: { weightKg: 70 } },
  };
  const draftOf = (id: string, over: Partial<IntakeDraft> = {}): IntakeDraft => ({
    id,
    clientName: 'Sara',
    step: 1,
    updatedAt: '2026-12-24T09:00:00.000Z',
    expiresAt: '2027-01-23T09:00:00.000Z',
    data: { vitals: { weightKg: 70 }, client: { sex: 'F', name: 'Sara' } },
    ...over,
  });

  const visit = (drafts: IntakeDraft[]) => {
    const sent: string[] = [];
    const server = { posts: [502, 409], list: 200, gone: '' };
    vi.stubGlobal('fetch', (url: string, init: { method?: string }) => {
      const method = init.method ?? 'GET';
      sent.push(`${method} ${url}`);
      if (method === 'POST') {
        const status = server.posts.shift() ?? 201;
        const body =
          status === 409 ? { status, code: 'ALREADY_SAVED', title: 'x' } : draftOf('new');
        return Promise.resolve(Response.json(body, { status }));
      }
      if (method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }));
      if (url === '/v1/intake-drafts')
        return Promise.resolve(Response.json({ items: drafts }, { status: server.list }));
      const found = drafts.find((d) => url.endsWith(d.id) && d.id !== server.gone);
      return Promise.resolve(
        Response.json(found ?? { status: 404, code: 'NOT_FOUND', title: 'x' }, {
          status: found ? 200 : 404,
        }),
      );
    });
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    const queryClient = new QueryClient();
    const draft = intakeSavedDraft(null);
    const { signal } = new AbortController();
    const save = intakeSaveOptions(queryClient, draft, 'intake-1', () => true);
    const discard = intakeDiscardOptions(queryClient, draft, 'intake-1', () => true);
    return {
      sent,
      server,
      draft,
      save: (input: IntakeDraftInput) => save.mutationFn({ input, signal }),
      discard: () => discard.mutationFn({ signal }),
    };
  };

  it('is found by what it holds, and the next save goes into it', async () => {
    const { sent, draft, save } = visit([
      draftOf('d1', { data: { client: { name: 'Sara', sex: 'M' } } }),
      draftOf('d2', { step: 2 }),
      draftOf('d3', { clientName: 'Ali' }),
      draftOf('d4'),
    ]);
    await expect(save(NAMED)).rejects.toMatchObject({ status: 502 });
    await save({ ...NAMED, step: 2 });
    expect(draft).toMatchObject({ id: 'd4', unanswered: null });
    expect(sent).toEqual([
      'POST /v1/intake-drafts',
      'POST /v1/intake-drafts',
      'GET /v1/intake-drafts',
      'GET /v1/intake-drafts/d1',
      'GET /v1/intake-drafts/d4',
      'PUT /v1/intake-drafts/d4',
    ]);
  });

  it('is found behind one that was deleted meanwhile', async () => {
    const { draft, save, server } = visit([draftOf('d3'), draftOf('d4')]);
    await expect(save(NAMED)).rejects.toMatchObject({ status: 502 });
    server.gone = 'd3';
    await save(NAMED);
    expect(draft.id).toBe('d4');
  });

  it('is found and deleted when the coach discards it', async () => {
    const { sent, save, discard } = visit([draftOf('d4')]);
    await expect(save(NAMED)).rejects.toMatchObject({ status: 502 });
    await discard();
    expect(sent.at(-1)).toBe('DELETE /v1/intake-drafts/d4');
  });

  it('keeps its key while the list of drafts does not load', async () => {
    const { server, draft, save } = visit([draftOf('d4')]);
    await expect(save(NAMED)).rejects.toMatchObject({ status: 502 });
    const { unanswered } = draft;
    server.list = 500;
    await expect(save(NAMED)).rejects.toMatchObject({ status: 500 });
    expect(unanswered).not.toBeNull();
    expect(draft.unanswered).toBe(unanswered);
  });

  it('is made again by the next save when it was deleted meanwhile', async () => {
    const { draft, save } = visit([]);
    await expect(save(NAMED)).rejects.toMatchObject({ status: 502 });
    await expect(save(NAMED)).rejects.toMatchObject({ code: 'ALREADY_SAVED' });
    await save(NAMED);
    expect(draft.id).toBe('new');
  });

  it('needs no delete when it was deleted meanwhile', async () => {
    const { sent, draft, save, discard } = visit([]);
    await expect(save(NAMED)).rejects.toMatchObject({ status: 502 });
    await discard();
    expect(draft.unanswered).toBeNull();
    expect(sent.at(-1)).toBe('GET /v1/intake-drafts');
  });
});

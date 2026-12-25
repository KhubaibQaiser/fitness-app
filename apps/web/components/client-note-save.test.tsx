// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, Activity } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Stay = { id: string; kind: string; message: unknown; button: { label: string } };
const toasts = vi.hoisted(() => new Map<string, unknown>());
vi.mock('@gymos/ui', async (actual) => ({
  ...(await actual<object>()),
  stayToast: (toast: { id: string }) => toasts.set(toast.id, toast),
  dismissToast: (id: string) => toasts.delete(id),
}));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { useClientPageNoteSheet } =
  await import('../../../packages/app/src/features/client-page/use-client-page-note-sheet');
const { createFailedSaves } = await import('../../../packages/app/src/provider/failed-saves');
const { clearKeptValues } = await import('../../../packages/app/src/features/shell/kept-values');
const presence = await import('../../../packages/app/src/features/shell/session-presence');
const { keptNotes, noteFailedSave } =
  await import('../../../packages/app/src/features/client-page/client-page-note-kept');

let coach = 'coach-1';
let answers: (() => Promise<Response>)[] = [];
let bodies: unknown[] = [];
let keys: (string | null)[] = [];
let rows: unknown[] = [];
let release: () => void = () => undefined;
let sheet: ReturnType<typeof useClientPageNoteSheet>;
let saves: ReturnType<typeof createFailedSaves>;
let client: QueryClient;
let root: Root;
let host: HTMLElement;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': status < 400 ? 'application/json' : 'application/problem+json' },
  });
const problem = (status: number) => () =>
  json({ type: 'about:blank', status, code: 'X', title: 'x' }, status);
const ok = () => json({ id: 'n1' }, 201);
const lost = (): Response => {
  throw new TypeError('Failed to fetch');
};
const held = (answer: () => Response) => () => {
  const slow = new Promise<void>((resolve) => {
    release = resolve;
  });
  return slow.then(answer);
};

const Page = () => {
  sheet = useClientPageNoteSheet('c1', () => undefined);
  return null;
};
const draw = (mode: 'visible' | 'hidden') =>
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <Activity mode={mode}>
          <Page />
        </Activity>
      </QueryClientProvider>,
    ),
  );
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
const openAnew = async () => {
  act(() => root.unmount());
  root = createRoot(host);
  draw('visible');
  await settle();
  act(() => sheet.show());
};
const write = (words: string) =>
  act(() => {
    sheet.editor.current = {
      focus: vi.fn(),
      getHTML: () => Promise.resolve(`<html><p>${words}</p></html>`),
    } as unknown as NonNullable<typeof sheet.editor.current>;
    sheet.onChangeText({ nativeEvent: { value: words } });
  });
const press = async () => {
  act(() => sheet.save());
  await settle();
};
const send = async (words: string, answer: () => Response) => {
  write(words);
  answers.push(held(answer));
  await press();
};
const fail = async () => {
  release();
  await settle();
};
const toast = () => [...toasts.values()][0] as Stay | undefined;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  coach = 'coach-1';
  answers = [];
  bodies = [];
  keys = [];
  rows = [];
  toasts.clear();
  clearKeptValues();
  document.cookie = 'gymos_hint=9999999999.9999999999';
  presence.setSessionPresence(true);
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.endsWith('/v1/me')) return json({ userId: coach });
    if (init?.method !== 'POST') return json({ items: rows });
    keys.push(new Headers(init.headers).get('idempotency-key'));
    bodies.push(JSON.parse(typeof init.body === 'string' ? init.body : ''));
    const answer = answers.shift();
    if (answer === undefined) throw new TypeError('Failed to fetch');
    return answer();
  });
  saves = createFailedSaves(vi.fn());
  client = new QueryClient({
    mutationCache: saves.mutationCache,
    defaultOptions: { queries: { retry: false } },
  });
  host = document.createElement('div');
  root = createRoot(host);
  draw('visible');
  await settle();
  act(() => sheet.show());
});

afterEach(() => {
  act(() => root.unmount());
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the time a note was written', () => {
  it('is the first press in UTC, also for a corrected text sent later', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-12-25T10:00:00Z');
    await send('Slept', problem(429));
    await fail();
    act(() => sheet.close());
    vi.setSystemTime('2026-12-25T10:20:00Z');
    await openAnew();
    await send('Slept well', ok);
    await fail();
    expect(bodies).toEqual([
      { body: '<p>Slept</p>', writtenAt: '2026-12-25T10:00:00.000Z' },
      { body: '<p>Slept well</p>', writtenAt: '2026-12-25T10:00:00.000Z' },
    ]);
    vi.useRealTimers();
  });
});

describe('a note with no answer', () => {
  const writtenAt = () => (bodies[0] as { writtenAt: string }).writtenAt;
  const row = (id: string, createdAt: string, body = '<p>Slept well</p>') => ({
    id,
    body,
    createdAt,
  });
  const noAnswer = async () => {
    await send('Slept well', lost);
    await fail();
  };

  it('goes again with the same request key', async () => {
    await noAnswer();
    await openAnew();
    await send('Slept well', ok);
    await fail();
    expect(keys[0]).toEqual(expect.any(String));
    expect(keys[1]).toBe(keys[0]);
  });

  it('is forgotten once the list holds it', async () => {
    await noAnswer();
    rows = [row('listed-1', writtenAt().replace('Z', '+00:00'))];
    await openAnew();
    expect(sheet.first).toBe('');
  });

  it('is forgotten when the server stored it under its own earlier time', async () => {
    await noAnswer();
    rows = [row('listed-2', '2020-01-01T00:00:00+00:00')];
    await openAnew();
    expect(sheet.first).toBe('');
  });

  it('is kept when the earlier note with its words was there before', async () => {
    act(() => root.unmount());
    rows = [row('n0', '2020-01-01T00:00:00+00:00')];
    client.clear();
    root = createRoot(host);
    draw('visible');
    await settle();
    act(() => sheet.show());
    await noAnswer();
    await openAnew();
    expect(sheet.first).toBe('<p>Slept well</p>');
  });

  it('is kept when the coach changed its words since', async () => {
    await noAnswer();
    rows = [row('n1', writtenAt(), '<p>Slept</p>')];
    await openAnew();
    expect(sheet.first).toBe('<p>Slept well</p>');
  });

  it('says it may be saved when opened again, and steps aside on Cancel', async () => {
    await noAnswer();
    await openAnew();
    expect(sheet.error).toContain('The note may be saved.');
    act(() => sheet.close());
    act(() => sheet.show());
    expect(sheet.first).toBe('');
    expect(sheet.error).toBe('');
  });
});

describe('the key of a kept note', () => {
  const lose = async (words: string) => {
    await send(words, lost);
    await fail();
  };

  it('is still its own after another note went out', async () => {
    await lose('Slept well');
    act(() => sheet.close());
    act(() => sheet.show());
    await send('Ate well', ok);
    await fail();
    act(() => sheet.show());
    await openAnew();
    await send('Slept well', ok);
    await fail();
    expect(keys[2]).toBe(keys[0]);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('is new once its words change', async () => {
    await lose('Slept');
    await openAnew();
    await send('Slept well', ok);
    await fail();
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('is new after the server refused the note', async () => {
    await send('Slept well', problem(422));
    await fail();
    act(() => sheet.close());
    await openAnew();
    await send('Slept well', ok);
    await fail();
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('is its own for each wording with no answer, and so is the line', async () => {
    await lose('Slept');
    await openAnew();
    await lose('Slept well');
    write('Slept');
    expect(sheet.error).toContain('The note may be saved.');
    await openAnew();
    await send('Slept', ok);
    await fail();
    expect(keys[2]).toBe(keys[0]);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('stays when the next try was pressed offline', async () => {
    await lose('Slept well');
    act(() => onlineManager.setOnline(false));
    await send('Slept well', lost);
    await fail();
    act(() => onlineManager.setOnline(true));
    await send('Slept well', ok);
    await fail();
    expect(new Set(keys).size).toBe(1);
  });
});

describe('a kept note', () => {
  const row = { id: 'n1', body: '<p>Slept well</p>', createdAt: '2020-01-01T00:00:00+00:00' };

  it('stays when the list holds only the same words saved just before', async () => {
    await send('Slept well', ok);
    await fail();
    act(() => sheet.show());
    await send('Slept well', lost);
    await fail();
    rows = [row];
    await openAnew();
    expect(sheet.first).toBe('<p>Slept well</p>');
  });

  it('is not forgotten while it is still out', async () => {
    await send('Slept well', lost);
    const still = release;
    rows = [{ ...row, id: 'never-saved-here' }];
    await openAnew();
    rows = [];
    still();
    await settle();
    await openAnew();
    expect(sheet.first).toBe('<p>Slept well</p>');
  });

  it('is not kept again when it fails after sign-out', async () => {
    await send('Slept well', lost);
    clearKeptValues();
    await fail();
    await openAnew();
    expect(sheet.first).toBe('');
  });

  it('raises may not for the note left behind, when the connection went after it was sent', async () => {
    await send('Slept well', lost);
    act(() => sheet.close());
    act(() => sheet.show());
    act(() => onlineManager.setOnline(false));
    await fail();
    expect(toast()).toMatchObject({ message: 'The note may not be saved.' });
  });

  it('says it may not be saved when the connection went after it was sent', async () => {
    await send('Slept well', lost);
    act(() => sheet.close());
    write('');
    act(() => onlineManager.setOnline(false));
    draw('hidden');
    await fail();
    expect(toast()).toMatchObject({ message: 'The note may not be saved.' });
  });
});

describe('a note the server refuses', () => {
  const refused = () =>
    json({ type: 'about:blank', status: 422, code: 'NOTE_REFUSED', title: 'x' }, 422);
  const cancelAndAddNote = () => {
    act(() => sheet.close());
    act(() => sheet.show());
  };

  it('steps aside on Cancel for the next note, and is kept', async () => {
    await send('First', refused);
    await fail();
    cancelAndAddNote();
    expect(sheet.first).toBe('');
    await send('Second', lost);
    await fail();
    cancelAndAddNote();
    expect(sheet.first).toBe('<p>First</p>');
    cancelAndAddNote();
    expect(sheet.first).toBe('');
    cancelAndAddNote();
    expect(sheet.first).toBe('<p>First</p>');
    cancelAndAddNote();
    expect(sheet.first).toBe('<p>Second</p>');
  });

  it('comes back after the empty sheet, also on a page opened anew', async () => {
    await send('First', refused);
    draw('hidden');
    await fail();
    await openAnew();
    expect(sheet.first).toBe('<p>First</p>');
    cancelAndAddNote();
    expect(sheet.first).toBe('');
    cancelAndAddNote();
    expect(sheet.first).toBe('<p>First</p>');
  });
});

describe('a note that fails after the coach has left', () => {
  it.each([
    ['refused', problem(429), 'error', "The note wasn't saved."],
    ['failing on the server', problem(500), 'warning', 'The note may not be saved.'],
    ['unanswered', lost, 'warning', 'The note may not be saved.'],
  ])('says it in a toast when %s', async (_how, answer, kind, message) => {
    await send('Slept well', answer);
    expect(bodies).toMatchObject([{ body: '<p>Slept well</p>' }]);
    draw('hidden');
    await fail();
    expect(toast()).toMatchObject({ kind, message, button: { label: 'Open client' } });
  });

  it('keeps what was written for Add note', async () => {
    await send('Slept well', problem(429));
    draw('hidden');
    await fail();
    await openAnew();
    expect(sheet.first).toBe('<p>Slept well</p>');
  });

  it('closes the sheet when the page is left, and opens it again for a failure after a return', async () => {
    await send('Slept well', problem(429));
    draw('hidden');
    draw('visible');
    await settle();
    expect(sheet.open).toBe(false);
    await fail();
    expect(sheet.open).toBe(true);
    expect(sheet.first).toBe('<p>Slept well</p>');
    expect(sheet.error).not.toBe('');
    expect(toasts.size).toBe(0);
  });

  const openSecondWhileFirstIsOut = async (answer: () => Response) => {
    await send('First', answer);
    draw('hidden');
    draw('visible');
    await settle();
    act(() => sheet.show());
    expect(sheet.first).toBe('');
  };

  it.each([
    ['refused', problem(429), 'error', "The note wasn't saved."],
    ['unanswered', lost, 'warning', 'The note may not be saved.'],
  ] as const)(
    'says a %s note while the sheet is open for the next one, and keeps it',
    async (_how, answer, kind, message) => {
      await openSecondWhileFirstIsOut(answer);
      await fail();
      expect(toast()).toMatchObject({ kind, message, button: { label: 'Open client' } });
      expect(sheet.open).toBe(true);
      expect(sheet.error).toBe('');
      await openAnew();
      expect(sheet.first).toBe('<p>First</p>');
    },
  );

  it('leaves the next note on screen when the first one is saved after all', async () => {
    await openSecondWhileFirstIsOut(ok);
    write('Second');
    await fail();
    expect(sheet.open).toBe(true);
  });

  it('leaves it to the toast that stays when the page is not on screen', async () => {
    await send('Slept well', problem(429));
    draw('hidden');
    await fail();
    expect(toasts.size).toBe(1);
  });

  it('takes the toast away when the corrected note is saved', async () => {
    await send('Slept wel', problem(429));
    draw('hidden');
    await fail();
    await openAnew();
    write('Slept well');
    answers.push(() => Promise.resolve(ok()));
    await press();
    expect(toasts.size).toBe(0);
    await openAnew();
    expect(sheet.first).toBe('');
  });

  it('starts empty while a note is still out, and a newer note does not hide its failure', async () => {
    await send('First', problem(429));
    const failFirst = release;
    await openAnew();
    expect(sheet.first).toBe('');
    write('Second');
    answers.push(() => Promise.resolve(ok()));
    await press();
    failFirst();
    await settle();
    expect(toast()).toMatchObject({ message: "The note wasn't saved." });
  });

  it('forgets on sign-out', async () => {
    await send('Slept well', problem(429));
    draw('hidden');
    await fail();
    clearKeptValues();
    await openAnew();
    expect(sheet.first).toBe('');
  });

  it('stores and shows nothing for another coach when the failure arrives late', async () => {
    await send('Slept well', problem(500));
    draw('hidden');
    presence.setSessionPresence(false);
    client.clear();
    saves.clear();
    clearKeptValues();
    coach = 'coach-2';
    presence.setSessionPresence(true);
    await fail();
    expect(toasts.size).toBe(0);
    await openAnew();
    expect(sheet.first).toBe('');
  });

  it('stays quiet while the coach is on the sheet', async () => {
    await send('Slept well', problem(429));
    await fail();
    expect(toasts.size).toBe(0);
    expect(sheet.error).not.toBe('');
  });

  it('fails at once while offline and keeps the note', async () => {
    onlineManager.setOnline(false);
    write('Slept well');
    await press();
    expect(sheet.saving).toBe(false);
    expect(sheet.error).toBe("Couldn't save the note. Check your connection, then save again.");
    await openAnew();
    expect(sheet.first).toBe('<p>Slept well</p>');
  });
});

describe('every unsaved note of a client', () => {
  const kept = () => keptNotes.read({ coachId: 'coach-1', place: '/clients/c1' }) ?? [];
  const at = (time: string) => vi.setSystemTime(new Date(`2026-12-25T${time}:00.000Z`));
  const failTwo = async () => {
    at('10:00');
    await send('First', problem(429));
    const failFirst = release;
    await openAnew();
    at('10:05');
    await send('Second', problem(429));
    draw('hidden');
    await fail();
    failFirst();
    await settle();
    await openAnew();
  };
  const saveAs = async (words: string) => {
    write(words);
    answers.push(() => Promise.resolve(ok()));
    await press();
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens the oldest, and the next one after it is saved', async () => {
    await failTwo();
    expect(sheet.first).toBe('<p>First</p>');
    await saveAs('First');
    await openAnew();
    expect(sheet.first).toBe('<p>Second</p>');
    await saveAs('Second');
    await openAnew();
    expect(sheet.first).toBe('');
  });

  it('keeps them when the sheet is cancelled', async () => {
    await failTwo();
    act(() => sheet.close());
    act(() => sheet.show());
    expect(sheet.first).toBe('<p>First</p>');
    expect(kept()).toHaveLength(2);
  });

  it('keeps the time a note was written, also when it is corrected and sent again', async () => {
    await failTwo();
    expect(kept().map((n) => n.writtenAt)).toEqual([
      '2026-12-25T10:00:00.000Z',
      '2026-12-25T10:05:00.000Z',
    ]);
    at('10:20');
    write('First, corrected');
    answers.push(held(problem(429)));
    await press();
    await fail();
    expect(kept()[0]).toMatchObject({
      html: '<p>First, corrected</p>',
      writtenAt: '2026-12-25T10:00:00.000Z',
    });
  });

  it('tells notes apart by their client and their entry', () => {
    const change = (clientId: string, entry: string) =>
      noteFailedSave(clientId).changeOf?.({ at: undefined, typed: { entry, html: '' } });
    expect(change('c1', 'e1')).toBe(change('c1', 'e1'));
    expect(change('c1', 'e1')).not.toBe(change('c1', 'e2'));
    expect(change('c1', 'e1')).not.toBe(change('c2', 'e1'));
  });
});

import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@gymos/contracts';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

type On = { onSuccess: () => void; onError: (error: unknown) => void };
const m = vi.hoisted(() => ({ sent: [] as On[] }));

vi.mock('react', async () => ({
  ...(await import('../../glass-deck/fake-react-test-runtime')).fakeReact,
  useId: () => 'note',
}));
vi.mock('../shell/session-presence', () => ({ getSessionPresence: () => true }));
vi.mock('../shell/say-failed-save', () => ({ useSayFailedSave: () => vi.fn() }));
vi.mock('../../api', () => ({
  useMe: () => ({ data: undefined }),
  useClientNotes: () => ({ data: undefined }),
  useCreateNote: () => ({
    isPending: false,
    reset: vi.fn(),
    mutateAsync: () =>
      new Promise<void>((onSuccess, onError) => m.sent.push({ onSuccess, onError })),
  }),
}));

const { useClientPageNoteSheet } = await import('./use-client-page-note-sheet');

const say = vi.fn();
const hook = () => render(() => useClientPageNoteSheet('c1', say));

const sendNote = async () => {
  hook().show();
  hook().editor.current = {
    getHTML: () => Promise.resolve('<p>Slept well</p>'),
    focus: vi.fn(),
  } as unknown as NonNullable<ReturnType<typeof hook>['editor']['current']>;
  hook().onChangeText({ nativeEvent: { value: 'Slept well' } });
  hook().save();
  await vi.waitFor(() => expect(m.sent).toHaveLength(1));
};

beforeEach(() => {
  resetRuntime();
  m.sent = [];
  say.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

it('closes and says the note is saved when the server says it already was', async () => {
  await sendNote();
  m.sent[0]?.onError(new ApiError(409, 'ALREADY_SAVED', 'x'));
  await vi.waitFor(() => expect(say).toHaveBeenLastCalledWith('Note saved.'));
  expect(hook()).toMatchObject({ open: false, error: '' });
  expect(say).toHaveBeenLastCalledWith('Note saved.');
});

it('stays open and says the note may be saved when its key was used before', async () => {
  await sendNote();
  m.sent[0]?.onError(new ApiError(422, 'IDEMPOTENCY_CONFLICT', 'x'));
  await vi.waitFor(() => expect(hook().error).not.toBe(''));
  expect(hook()).toMatchObject({
    open: true,
    error:
      'Something went wrong on the server. The note may be saved. Look at the notes before you save it again.',
  });
});

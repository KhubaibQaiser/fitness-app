// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { GdConfirmDialog } =
  await import('../../../packages/app/src/glass-deck/gd-confirm-dialog/gd-confirm-dialog');
const { PlanDeckRenameSheet } =
  await import('../../../packages/app/src/features/plan-deck/plan-deck-rename-sheet');
const { ClientPageNotes } =
  await import('../../../packages/app/src/features/client-page/client-page-notes');
const { GdOutOfDate } =
  await import('../../../packages/app/src/glass-deck/gd-out-of-date/gd-out-of-date');
const { useOutOfDate } =
  await import('../../../packages/app/src/glass-deck/gd-out-of-date/use-out-of-date');

let root: Root;
let host: HTMLElement;
const draw = (node: ReactNode) =>
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        {node}
      </TamaguiProvider>,
    ),
  );
const button = (label: string): HTMLButtonElement => {
  const found = [...host.querySelectorAll('button')].find((b) => b.textContent === label);
  if (found === undefined) throw new Error(`no button "${label}"`);
  return found;
};
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  Reflect.set(Element.prototype, 'animate', () => ({
    finished: Promise.resolve(),
    cancel: () => undefined,
  }));
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe('the failure line in a dialog (shared 9.61)', () => {
  it('takes the place of the line, describes the dialog and is announced', () => {
    draw(
      <GdConfirmDialog
        open
        title="Discard?"
        line="It can't be undone."
        failure={{ words: 'The draft was not discarded.', isUnsure: false, attempt: 1 }}
        keepLabel="Keep"
        dropLabel="Try again"
        onKeep={() => undefined}
        onDrop={() => undefined}
      />,
    );
    const line = host.querySelector('[role=alert]');
    expect(line?.textContent).toBe('The draft was not discarded.');
    expect(line?.querySelector('svg')).not.toBeNull();
    expect(host.querySelector('[role=alertdialog]')?.getAttribute('aria-describedby')).toBe(
      line?.id,
    );
    expect(host.textContent).not.toContain("It can't be undone.");
  });
});

describe('the failure line in the plan name sheet (shared 9.61)', () => {
  const rename = {
    open: true,
    planId: 'p1',
    was: '',
    value: 'Cut',
    version: 3,
    error: '',
    failure: null,
    moved: false,
    saving: false,
    show: () => undefined,
    close: () => undefined,
    set: () => undefined,
    save: () => undefined,
  };
  const failure = { words: 'The connection dropped. Try again.', isUnsure: false, attempt: 1 };

  it('shows the line with its mark, and the main button reads "Try again"', () => {
    draw(<PlanDeckRenameSheet r={{ ...rename, failure }} />);
    const lines = host.querySelectorAll('[role=alert]');
    expect(lines).toHaveLength(1);
    expect(lines[0]?.textContent).toBe('The connection dropped. Try again.');
    expect(lines[0]?.querySelector('svg')).not.toBeNull();
    expect(host.querySelector('input')?.getAttribute('aria-describedby')).toContain(lines[0]?.id);
    button('Try again');
  });

  it('keeps the small line for a plan that moved, and "Save name" before a failure', () => {
    draw(<PlanDeckRenameSheet r={rename} />);
    button('Save name');
    draw(<PlanDeckRenameSheet r={{ ...rename, moved: true, error: 'It moved.' }} />);
    expect(host.querySelector('.fe')?.textContent).toBe('It moved.');
    button('Close');
  });
});

describe('the mark on a part (shared 9.61), on Notes', () => {
  const NOTE = {
    id: 'n1',
    clientId: 'c1',
    outletId: 'o1',
    coachId: 'u1',
    body: 'Knee pain on Monday',
    createdAt: '2026-12-20T08:00:00Z',
    updatedAt: '2026-12-20T08:00:00Z',
    deletedAt: null,
  };
  const read = vi.fn<() => Promise<(typeof NOTE)[]>>();
  let client: QueryClient;
  const Notes = () => {
    const notes = useQuery({ queryKey: ['notes'], queryFn: read, retry: false });
    const outOfDate = useOutOfDate(notes);
    return (
      <ClientPageNotes
        notes={{
          items: notes.data ?? [],
          pending: notes.isPending,
          failed: notes.isLoadingError,
          retry: () => void notes.refetch(),
          outOfDate,
        }}
        today="2026-12-23"
        onAdd={() => undefined}
      />
    );
  };
  const refresh = () => act(() => void client.invalidateQueries({ queryKey: ['notes'] }));

  beforeEach(() => {
    read.mockReset();
    client = new QueryClient();
    read.mockResolvedValueOnce([NOTE]);
  });
  const show = async () => {
    draw(
      <QueryClientProvider client={client}>
        <Notes />
      </QueryClientProvider>,
    );
    await pass(50);
  };

  it('keeps the notes and says "Out of date" when a refresh fails, then leaves when one works', async () => {
    await show();
    const status = host.querySelector('[role=status]');
    expect(status?.textContent).toBe('');
    read.mockRejectedValueOnce(new Error('500'));
    refresh();
    await pass(50);
    expect(host.textContent).toContain('Knee pain on Monday');
    expect(status?.textContent).toBe('Out of dateTry again');
    let answer: (notes: (typeof NOTE)[]) => void = () => undefined;
    read.mockReturnValueOnce(new Promise((done) => (answer = done)));
    act(() => button('Try again').click());
    await pass(10);
    expect(button('Trying…').getAttribute('aria-disabled')).toBe('true');
    act(() => button('Trying…').click());
    expect(read).toHaveBeenCalledTimes(3);
    answer([NOTE]);
    await pass(500);
    expect(status?.textContent).toBe('');
  });

  it('has a disc that tries again by itself, on the corner of a part with no title row', () => {
    const onTry = vi.fn();
    const mark = (isTrying: boolean) =>
      draw(<GdOutOfDate isShown isTrying={isTrying} onTry={onTry} hasTitleRow={false} />);
    mark(false);
    expect(host.querySelector('[role=status]')?.classList.contains('bare')).toBe(true);
    const disc = () => host.querySelector<HTMLButtonElement>('button.dot');
    expect(disc()?.getAttribute('aria-label')).toBe('Out of date. Try again');
    act(() => disc()?.click());
    expect(onTry).toHaveBeenCalledTimes(1);
    mark(true);
    expect(disc()?.getAttribute('aria-label')).toBe('Trying…');
    expect(disc()?.getAttribute('aria-disabled')).toBe('true');
    act(() => disc()?.click());
    expect(onTry).toHaveBeenCalledTimes(1);
  });

  it('shows no mark without a connection, and the error line on a failed first load', async () => {
    await show();
    read.mockRejectedValueOnce(new Error('500'));
    refresh();
    await pass(50);
    act(() => onlineManager.setOnline(false));
    await pass(500);
    expect(host.querySelector('[role=status]')?.textContent).toBe('');
    act(() => root.unmount());
    onlineManager.setOnline(true);
    root = createRoot(host);
    client = new QueryClient();
    read.mockReset();
    read.mockRejectedValue(new Error('500'));
    await show();
    expect(host.textContent).toContain("Couldn't load the notes.");
    expect(host.querySelector('[role=status]')?.textContent).toBe('');
  });
});

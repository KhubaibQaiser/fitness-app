// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ClientPageNoteBody } from './client-page-note-body';

const address = 'https://example.com/guide';
const richBody = '<p>Guide with <strong>formatted text</strong></p>';
vi.mock('tamagui', () => ({ View: 'section', Text: 'output' }));
vi.mock('react-native-enriched-html', () => ({
  EnrichedText: ({
    children,
    onLinkPress,
  }: {
    children: string;
    onLinkPress: (link: { url: string }) => void;
  }) => (
    <a
      href={address}
      data-note-html={children}
      onClick={(event) => {
        event.preventDefault();
        onLinkPress({ url: address });
      }}
    >
      Guide
    </a>
  ),
}));

let root: Root | undefined;
let host: HTMLElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body.appendChild(document.createElement('main'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('renders an older plain note as one paragraph per line', () => {
  act(() => root?.render(<ClientPageNoteBody body={'First\r\nSecond\nThird'} />));
  expect([...host.querySelectorAll('p')].map((line) => line.textContent)).toEqual([
    'First',
    'Second',
    'Third',
  ]);
});

it('announces the first link click, opens on the second, and cancels middle-click while mounted', async () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  await act(async () => {
    root?.render(<ClientPageNoteBody body={richBody} />);
    await Promise.resolve();
  });
  const link = host.querySelector('a');
  if (link === null) throw new Error('The rich note did not load');
  expect(link.getAttribute('data-note-html')).toBe(richBody);

  act(() => link.click());
  expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe(address);
  expect(open).not.toHaveBeenCalled();

  act(() => link.click());
  expect(open).toHaveBeenCalledExactlyOnceWith(address, '_blank', 'noopener,noreferrer');

  const middleClick = () => {
    const event = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(middleClick()).toBe(true);

  act(() => root?.unmount());
  root = undefined;
  expect(middleClick()).toBe(false);
});

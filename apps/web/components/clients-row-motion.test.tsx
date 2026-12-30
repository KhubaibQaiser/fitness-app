// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as MotionModule from '../../../packages/app/src/features/clients/use-clients-row-motion';
import { stubFinishedAccountAnimations } from './account-test-fixtures';

// The web build aliases these (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/** The roster rows' first entrance (Clients 7.1). */
let motion: typeof MotionModule;
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  motion = await import('../../../packages/app/src/features/clients/use-clients-row-motion');
}, 30_000);

afterAll(() => vi.unstubAllGlobals());

let root: Root | null = null;
let restoreAnimations: (() => void) | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
  restoreAnimations?.();
  restoreAnimations = undefined;
  vi.useRealTimers();
});

const drawn = [0, 1, 2].map((index) => ({ id: `c${index}`, index }));
const mountRows = () => {
  restoreAnimations = stubFinishedAccountAnimations();
  const animate = vi.spyOn(Element.prototype, 'animate');
  const Harness = ({ listKey, items }: { listKey: string | null; items: typeof drawn }) => {
    const m = motion.useClientsRowMotion(listKey, items, items.length, 'desktop', false);
    return (
      <section ref={m.list}>
        {items.map((item) => (
          <article
            key={item.id}
            id={item.id}
            role="listitem"
            aria-posinset={item.index + 1}
            aria-setsize={items.length}
            aria-current={item.index === 2 || undefined}
            ref={m.register(item.id)}
          >
            {item.id}
          </article>
        ))}
      </section>
    );
  };
  const host = document.body.appendChild(document.createElement('main'));
  root = createRoot(host);
  const render = (listKey: string | null, items = drawn) =>
    act(() => root?.render(<Harness listKey={listKey} items={items} />));
  return { animate, host, render };
};

describe('the rows when the first answer lands (7.1)', () => {
  it('enter in list order on a normal arrival', () => {
    const { animate, render } = mountRows();
    render(null);
    render('all');
    expect(animate).toHaveBeenCalledTimes(3);
  });

  it('keeps a leaving row as an inert, hidden copy until the leave animation ends', () => {
    vi.useFakeTimers();
    const { host, render } = mountRows();
    render('all');
    const original = host.querySelector('#c2');
    expect(original).not.toBeNull();

    render('filtered', drawn.slice(0, 2));
    expect(host.querySelector('#c2')).toBeNull();
    const copy = host.querySelector('article[aria-hidden="true"]');
    expect(copy).not.toBeNull();
    expect(copy).not.toBe(original);
    expect(copy?.textContent).toBe('c2');
    expect(copy?.getAttribute('role')).toBeNull();
    expect(copy?.getAttribute('aria-posinset')).toBeNull();
    expect(copy?.getAttribute('aria-setsize')).toBeNull();
    expect(copy?.getAttribute('aria-current')).toBeNull();
    if (!(copy instanceof HTMLElement)) throw new Error('Expected an HTML copy of the row');
    expect(copy.inert).toBe(true);
    expect(original?.getAttribute('id')).toBe('c2');
    expect(original?.getAttribute('role')).toBe('listitem');
    expect(original?.getAttribute('aria-posinset')).toBe('3');
    expect(original?.getAttribute('aria-setsize')).toBe('3');
    expect(original?.getAttribute('aria-current')).toBe('true');
    expect(original?.getAttribute('aria-hidden')).toBeNull();

    act(() => void vi.advanceTimersByTime(159));
    expect(host.contains(copy)).toBe(true);
    act(() => void vi.advanceTimersByTime(1));
    expect(host.contains(copy)).toBe(false);
  });
});

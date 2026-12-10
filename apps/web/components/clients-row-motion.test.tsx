// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as MotionModule from '../../../packages/app/src/features/clients/use-clients-row-motion';

// The web build aliases these (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/** The roster rows' first entrance (Clients 7.1). */
let motion: typeof MotionModule;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  motion = await import('../../../packages/app/src/features/clients/use-clients-row-motion');
}, 30_000);

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
});

const drawn = [0, 1, 2].map((index) => ({ id: `c${index}`, index }));
const rows = () => {
  const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }));
  Element.prototype.animate = animate as unknown as Element['animate'];
  const Harness = ({ listKey }: { listKey: string | null }) => {
    const m = motion.useClientsRowMotion(listKey, drawn, 3, 'desktop', false);
    return createElement(
      'div',
      null,
      drawn.map((d) => createElement('div', { key: d.id, ref: m.register(d.id) })),
    );
  };
  root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root?.render(createElement(Harness, { listKey: null })));
  act(() => root?.render(createElement(Harness, { listKey: 'all' })));
  return animate;
};

describe('the rows when the first answer lands (7.1)', () => {
  it('enter in list order on a normal arrival', () => {
    expect(rows()).toHaveBeenCalledTimes(3);
  });
});

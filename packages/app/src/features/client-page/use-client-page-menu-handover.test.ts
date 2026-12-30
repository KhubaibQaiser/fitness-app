// @vitest-environment jsdom
import { EventEmitter, once } from 'node:events';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useClientPageMenuHandover } from './use-client-page-menu-handover';

let root: Root | null;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('section'));
});
afterEach(() => {
  act(() => root?.unmount());
  vi.unstubAllGlobals();
});

const commit = (change: () => void) =>
  act(async () => {
    change();
    await Promise.resolve();
  });

const setup = (exits: Promise<unknown>[]) => {
  const element = document.createElement('section');
  Object.defineProperty(element, 'getAnimations', {
    value: () => exits.map((finished) => ({ finished })),
  });
  const menu = { current: element };
  const next = vi.fn();
  let result: ReturnType<typeof useClientPageMenuHandover> | undefined;

  const Harness = ({ onNext }: { onNext: () => void }) => {
    result = useClientPageMenuHandover(menu, onNext);
    return null;
  };
  const draw = (onNext: () => void = next) => {
    act(() => root?.render(createElement(Harness, { onNext })));
  };
  const read = () => {
    if (result === undefined) throw new Error('Handover is not mounted');
    return result;
  };
  draw();
  return { draw, read, next };
};

describe('the menu hands over to the sheet (7.8)', () => {
  it('holds until every exit ends, then calls the action captured when it started', async () => {
    const exit = new EventEmitter();
    const { draw, read, next } = setup([Promise.resolve(), once(exit, 'end')]);
    await commit(() => read().start());
    expect(read().handing).toBe(true);
    expect(next).not.toHaveBeenCalled();
    const later = vi.fn();
    draw(later);
    await commit(() => {
      exit.emit('end');
    });
    expect(next).toHaveBeenCalledTimes(1);
    expect(later).not.toHaveBeenCalled();
    expect(read().handing).toBe(false);
  });

  it('opens the sheet at once when nothing moves', async () => {
    const { read, next } = setup([]);
    await commit(() => read().start());
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('opens the sheet when an exit is cancelled', async () => {
    const exit = new EventEmitter();
    const { read, next } = setup([once(exit, 'end')]);
    await commit(() => read().start());
    await commit(() => {
      exit.emit('error', new Error('cancelled'));
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('opens nothing when the page has gone', async () => {
    const exit = new EventEmitter();
    const { read, next } = setup([once(exit, 'end')]);
    await commit(() => read().start());
    act(() => root?.unmount());
    root = null;
    await commit(() => {
      exit.emit('end');
    });
    expect(next).not.toHaveBeenCalled();
  });
});

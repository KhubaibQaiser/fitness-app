// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { usePlanDeckChanges } from './use-plan-deck-changes';
import { usePlanDeckSave } from './use-plan-deck-save';

type Feedback = Pick<Parameters<typeof usePlanDeckChanges>[0], 'landed' | 'savedAfterAll'>;

const changes = vi.hoisted(() => {
  const queue = { count: 0, isSaving: false };
  const useChanges = vi.fn((_feedback: Feedback) => ({
    ...queue,
    undoing: 0,
    isReading: false,
    isUnread: false,
    mayBeSaved: false,
    isFromSave: false,
    failure: null,
  }));
  return { queue, useChanges };
});
vi.mock('./use-plan-deck-changes', () => ({ usePlanDeckChanges: changes.useChanges }));

const Harness = () => {
  const plan = usePlanDeckSave({
    clientId: 'client',
    saved: null,
    readAt: 0,
    reload: () => Promise.resolve(null),
    settle: () => Promise.resolve(),
    say: () => undefined,
    notify: () => undefined,
    onLost: () => undefined,
    onShowFood: () => undefined,
  });
  return <output>{plan.barWith(null)?.kind ?? 'none'}</output>;
};

const feedback = (): Feedback => {
  const call = changes.useChanges.mock.lastCall;
  if (call === undefined) throw new Error('Plan save hook has not rendered');
  return call[0];
};

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;

const render = (count = 0, isSaving = false) =>
  act(() => {
    changes.queue.count = count;
    changes.queue.isSaving = isSaving;
    root.render(<Harness />);
  });

beforeEach(() => {
  changes.useChanges.mockClear();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  root = createRoot(host);
  render();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('Plan save feedback when the queue changes', () => {
  it('clears saved feedback when editing so an empty queue cannot show it again', () => {
    act(() => feedback().landed());
    expect(host.textContent).toBe('saved');

    render(1);
    expect(host.textContent).toBe('waiting');
    render();
    expect(host.textContent).toBe('none');
  });

  it('clears the arrived notice but keeps saved feedback while a save is in flight', () => {
    act(() => {
      feedback().landed();
      feedback().savedAfterAll(1);
    });
    expect(host.textContent).toBe('arrived');

    render(1, true);
    expect(host.textContent).toBe('saving');
    render();
    expect(host.textContent).toBe('saved');
  });

  it('clears saved feedback when a save ends with changes still waiting', () => {
    act(() => feedback().landed());
    render(1, true);
    render(1);
    expect(host.textContent).toBe('waiting');

    render();
    expect(host.textContent).toBe('none');
  });
});

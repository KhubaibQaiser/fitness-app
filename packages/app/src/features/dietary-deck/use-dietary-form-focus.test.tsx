// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDietaryForm } from './use-dietary-form';

const state = vi.hoisted(() => {
  const ref: { current: HTMLDivElement | null } = { current: null };
  return { ready: false, desktop: true, ref };
});
const detail = { client: { name: 'Demo Client' }, plans: [] };
vi.mock('@gymos/platform', () => ({ useDebouncedValue: (value: unknown) => value }));
vi.mock('../../api', () => ({
  useClientDetail: () => ({ data: state.ready ? detail : undefined }),
  useDietaryPreview: () => ({}),
  useMe: () => ({}),
  usePutDietaryHeld: () => ({}),
}));
vi.mock('../task-form/use-task-form', () => ({
  useTaskForm: () => ({ desktop: state.desktop, ref: state.ref }),
}));
vi.mock('../task-form/use-task-form-save', () => ({
  useTaskFormSave: () => ({ checking: false }),
}));

const Probe = () => {
  useDietaryForm({ clientId: 'c1', direct: false });
  return null;
};

let root: Root;
let host: HTMLDivElement;
const draw = () => act(() => root.render(<Probe />));
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  state.ready = false;
  state.desktop = true;
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  const chip = document.createElement('button');
  chip.className = 'chip';
  host.append(chip);
  document.body.append(host);
  state.ref.current = host;
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => root.unmount());
  state.ref.current = null;
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('dietary form focus after data arrives', () => {
  it('waits for data and focuses after 60 ms using the desktop state when it became ready', async () => {
    draw();
    const chip = host.querySelector('button');
    await pass(60);
    expect(document.activeElement).toBe(document.body);

    state.ready = true;
    draw();
    await pass(59);
    expect(document.activeElement).toBe(document.body);

    state.desktop = false;
    draw();
    await pass(1);
    expect(document.activeElement).toBe(chip);
  });

  it('does not schedule focus when a ready phone form becomes desktop', async () => {
    state.ready = true;
    state.desktop = false;
    draw();
    state.desktop = true;
    draw();
    await pass(60);
    expect(document.activeElement).toBe(document.body);
  });

  it('cancels the scheduled focus when data is lost', async () => {
    state.ready = true;
    draw();
    await pass(59);
    state.ready = false;
    draw();
    await pass(1);
    expect(document.activeElement).toBe(document.body);
  });
});

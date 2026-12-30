// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGdSidebarToggle } from './use-gd-sidebar-toggle';

const mocks = vi.hoisted(() => {
  const firstToggle = vi.fn();
  return { firstToggle, nextToggle: vi.fn(), currentToggle: firstToggle };
});

vi.mock('@gymos/ui', () => ({
  GD_SIDE_EASE: '240ms ease-out',
  gdSidebarTogglePlace: () => ({ start: 8, top: 16 }),
  useGdColors: () => ({ ink: 'black' }),
  useReducedMotion: () => false,
}));
vi.mock('../use-gd-sidebar-compact', () => ({
  useGdSidebarCompact: () => ({
    compact: false,
    moved: false,
    toggle: mocks.currentToggle,
    name: 'Compact sidebar',
    expanded: true,
    tip: 'Compact sidebar',
  }),
}));

const Probe = () => {
  useGdSidebarToggle();
  return null;
};

let root: Root;
let input: HTMLInputElement;
const draw = () => act(() => root.render(<Probe />));

const press = (target: EventTarget, modifiers: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    key: '[',
    bubbles: true,
    cancelable: true,
    ...modifiers,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.clearAllMocks();
  mocks.currentToggle = mocks.firstToggle;
  root = createRoot(document.createElement('div'));
  input = document.body.appendChild(document.createElement('input'));
});

afterEach(() => {
  act(() => root.unmount());
  input.remove();
  vi.unstubAllGlobals();
});

describe('the sidebar document shortcut', () => {
  it('is installed only while the sidebar is rendered', () => {
    expect(press(document).defaultPrevented).toBe(false);
    draw();
    expect(press(document).defaultPrevented).toBe(true);
    expect(mocks.firstToggle).toHaveBeenCalledTimes(1);
    act(() => root.render(null));
    expect(press(document).defaultPrevented).toBe(false);
    expect(mocks.firstToggle).toHaveBeenCalledTimes(1);
  });

  it('uses the current callback after a render and leaves text entry alone', () => {
    draw();
    expect(press(input).defaultPrevented).toBe(false);
    expect(press(document, { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(mocks.firstToggle).not.toHaveBeenCalled();

    mocks.currentToggle = mocks.nextToggle;
    draw();
    expect(press(document).defaultPrevented).toBe(true);
    expect(mocks.firstToggle).not.toHaveBeenCalled();
    expect(mocks.nextToggle).toHaveBeenCalledTimes(1);
  });
});

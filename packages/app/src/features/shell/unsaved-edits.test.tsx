// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hasUnsavedEdits, useUnsavedEdits } from './use-unsaved-edits';

let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  vi.unstubAllGlobals();
});

const Task = ({ unsaved }: { unsaved: boolean }) => {
  useUnsavedEdits(unsaved);
  return null;
};

it('keeps each mounted unsaved task registered until it saves or leaves', () => {
  const render = (first: boolean, second: boolean | null) =>
    act(() =>
      root?.render(
        <>
          <Task unsaved={first} />
          {second === null ? null : <Task unsaved={second} />}
        </>,
      ),
    );

  render(false, false);
  expect(hasUnsavedEdits()).toBe(false);
  render(true, true);
  expect(hasUnsavedEdits()).toBe(true);
  render(false, true);
  expect(hasUnsavedEdits()).toBe(true);
  render(false, null);
  expect(hasUnsavedEdits()).toBe(false);
});

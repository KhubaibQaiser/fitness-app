// @vitest-environment jsdom
import assert from 'node:assert/strict';
import { act, createElement, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PLAN_STAMP_MS, usePlanDeckStamp } from './use-plan-deck-stamp';

type Page = { page: string };
type Stamp = ReturnType<typeof usePlanDeckStamp<Page>>;
type Options = Parameters<typeof usePlanDeckStamp<Page>>[0];

let root: Root;
let current: Stamp | undefined;

const Probe = (options: Options) => {
  const next = usePlanDeckStamp<Page>(options);
  useLayoutEffect(
    function exposeCommittedStamp() {
      current = next;
    },
    [next],
  );
  return null;
};

const stamp = () => {
  assert.ok(current);
  return current;
};
const render = (options: Options) => {
  act(() => root.render(createElement(Probe, options)));
};
const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => root.unmount());
  current = undefined;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('holds the published page under the stamp for 1,100 ms, then places the live one', () => {
  const placed = vi.fn();
  render({ refetching: false, placed });
  const page = { page: 'draft' };
  act(() => stamp().hold(page));
  expect(stamp().page).toBe(page);

  advance(PLAN_STAMP_MS - 1);
  expect(stamp().page).toBe(page);
  expect(placed).not.toHaveBeenCalled();
  advance(1);

  expect(stamp().page).toBeNull();
  expect(placed).toHaveBeenCalledOnce();
});

it('keeps the hold until the live plan has been read and then runs the latest placement callback', () => {
  const initial = vi.fn();
  const whileReading = vi.fn();
  const settled = vi.fn();
  render({ refetching: true, placed: initial });
  const page = { page: 'draft' };
  act(() => stamp().hold(page));
  advance(PLAN_STAMP_MS - 1);

  render({ refetching: true, placed: whileReading });
  advance(1);
  expect(stamp().page).toBe(page);
  expect(initial).not.toHaveBeenCalled();
  expect(whileReading).not.toHaveBeenCalled();

  render({ refetching: false, placed: settled });
  expect(stamp().page).toBeNull();
  expect(settled).toHaveBeenCalledOnce();
  expect(initial).not.toHaveBeenCalled();
  expect(whileReading).not.toHaveBeenCalled();
});

it('leaving the page cancels the hold and the stamp never plays again on the way back', () => {
  const placed = vi.fn();
  const options = { refetching: false, placed };
  render(options);
  act(() => stamp().hold({ page: 'draft' }));
  act(() => stamp().drop());
  expect(stamp().page).toBeNull();

  advance(PLAN_STAMP_MS);
  render(options);
  expect(stamp().page).toBeNull();
  expect(placed).not.toHaveBeenCalled();
});

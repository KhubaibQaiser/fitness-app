// @vitest-environment jsdom
import { act, createElement, createRef, useImperativeHandle, type Ref } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanSummary } from '@gymos/contracts';
import { usePlanDeckNotPublished } from './use-plan-deck-not-published';

const LINE = "Version 42 wasn't published. It is still saved as a draft.";
const say = vi.fn();
let announce: (text: string) => void;
let shownId: string | null;
let status: PlanSummary['status'];
let root: Root;
type NoticeModel = ReturnType<typeof usePlanDeckNotPublished>;
const model = createRef<NoticeModel>();

const summary = (version: number, state: PlanSummary['status']): PlanSummary => ({
  id: `p${version}`,
  version,
  title: null,
  status: state,
  targets: { kcal: 1890, proteinG: 150, carbsG: 160, fatG: 72, fiberG: 28 },
  publishedAt: null,
});

const Reader = ({
  shownId,
  status,
  announce,
  ref,
}: {
  shownId: string | null;
  status: PlanSummary['status'];
  announce: (text: string) => void;
  ref: Ref<NoticeModel>;
}) => {
  const notice = usePlanDeckNotPublished({
    shownId,
    plans: [summary(42, status), summary(40, 'NEEDS_REVIEW')],
    say: announce,
  });
  useImperativeHandle(ref, () => notice, [notice]);
  return null;
};

const show = () => {
  act(() => root.render(createElement(Reader, { shownId, status, announce, ref: model })));
  if (model.current === null) throw new Error('The plan reader did not render');
  return model.current;
};

const refuse = (id: string) => {
  const current = show();
  act(() => current.refused(id));
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  say.mockClear();
  announce = say;
  shownId = 'p42';
  status = 'DRAFT';
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('a refused publish, when the page moves to another version (O580)', () => {
  it('says once what happened to that version, only while another one shows', () => {
    refuse('p42');
    expect(show().line).toBeNull();
    shownId = null;
    expect(show().line).toBeNull();
    shownId = 'p40';
    expect(show().line).toBe(LINE);
    show();
    expect(say).toHaveBeenCalledExactlyOnceWith(LINE);
  });
  it('does not repeat an announcement when the callback changes while the line stays visible', () => {
    refuse('p42');
    shownId = 'p40';
    expect(show().line).toBe(LINE);
    const nextSay = vi.fn();
    announce = nextSay;
    expect(show().line).toBe(LINE);
    expect(say).toHaveBeenCalledExactlyOnceWith(LINE);
    expect(nextSay).not.toHaveBeenCalled();

    shownId = null;
    show();
    shownId = 'p40';
    show();
    expect(nextSay).toHaveBeenCalledExactlyOnceWith(LINE);
  });
  it('is gone for good once the coach opens that draft', () => {
    refuse('p42');
    shownId = 'p40';
    show();
    shownId = 'p42';
    show();
    shownId = 'p40';
    show();
    expect(show().line).toBeNull();
  });
  it('stays while the next page loads', () => {
    refuse('p42');
    shownId = 'p40';
    show();
    shownId = null;
    show();
    shownId = 'p40';
    expect(show().line).toBe(LINE);
  });
  it('is gone once it is forgotten: a new publish starts, or the coach leaves', () => {
    refuse('p42');
    shownId = 'p40';
    show();
    const model = show();
    act(() => model.forget());
    expect(show().line).toBeNull();
  });
  it('a refusal right after one was forgotten is still said', () => {
    refuse('p42');
    shownId = 'p40';
    show();
    const model = show();
    act(() => model.forget());
    shownId = 'p42';
    refuse('p42');
    show();
    shownId = 'p40';
    expect(show().line).toBe(LINE);
  });
  it('is not said when the draft no longer exists', () => {
    refuse('p42');
    shownId = 'p40';
    status = 'ARCHIVED';
    expect(show().line).toBeNull();
    expect(say).not.toHaveBeenCalled();
  });
  it('a refusal of the live plan keeps the line about the draft', () => {
    refuse('p42');
    shownId = 'p40';
    show();
    refuse('p40');
    expect(show().line).toBe(LINE);
  });
});

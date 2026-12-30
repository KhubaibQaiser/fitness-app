// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGdSheetInert } from './use-gd-sheet-inert';

const Probe = ({ open, mounted }: { open: boolean; mounted: boolean }) => {
  const ref = useGdSheetInert(open);
  return mounted ? createElement('div', { ref }) : null;
};

let host: HTMLDivElement;
let background: HTMLDivElement;
let root: Root;
const at = (open: boolean, mounted = true) =>
  act(() => root.render(createElement(Probe, { open, mounted })));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body.appendChild(document.createElement('div'));
  background = document.body.appendChild(document.createElement('div'));
  background.inert = false;
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  background.remove();
  vi.unstubAllGlobals();
});

describe('the web sheet holds the page inert only while it is open (9.6)', () => {
  it('claims only once the sheet is open and its element exists', () => {
    at(true, false);
    expect(background.inert).toBe(false);
    at(true);
    expect(background.inert).toBe(true);
  });

  it('lets go on close while the leaving sheet is still mounted', () => {
    at(true);
    const sheet = host.firstElementChild;
    expect(background.inert).toBe(true);
    at(false);
    expect(host.firstElementChild).toBe(sheet);
    expect(background.inert).toBe(false);
  });

  it('lets go on unmount and claims again on a second opening', () => {
    at(true);
    act(() => root.render(null));
    expect(background.inert).toBe(false);
    at(true);
    expect(background.inert).toBe(true);
  });
});

// @vitest-environment jsdom
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useClientPageUncovered } from '../../../packages/app/src/features/client-page/use-client-page-uncovered';

let root: Root;
let host: HTMLElement;
const Page = ({ covered, opener = true }: { covered: boolean; opener?: boolean }) => {
  const back = useRef<HTMLButtonElement>(null);
  useClientPageUncovered(covered, back);
  return (
    <>
      <button ref={back}>Back</button>
      {opener ? <button>Log weigh-in</button> : null}
    </>
  );
};
const draw = (covered: boolean, opener = true) =>
  act(() => root.render(<Page covered={covered} opener={opener} />));
const focused = () => document.activeElement?.textContent;
const blur = () => {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) throw new Error('Expected a focused HTML element');
  active.blur();
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it('after a form opened from its own address closes, focus goes to Back', () => {
  draw(true);
  expect(document.activeElement).toBe(document.body);
  draw(false);
  expect(focused()).toBe('Back');
});

it('goes back to the control that opened the form', () => {
  draw(false);
  host.querySelectorAll('button')[1]?.focus();
  draw(true);
  blur();
  draw(false);
  expect(focused()).toBe('Log weigh-in');
});

it('goes to Back when that control has left the page', () => {
  draw(false);
  host.querySelectorAll('button')[1]?.focus();
  draw(true);
  draw(true, false);
  draw(false, false);
  expect(focused()).toBe('Back');
});

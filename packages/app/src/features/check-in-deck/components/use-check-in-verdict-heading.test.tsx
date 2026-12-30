// @vitest-environment jsdom
import { act, type RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useCheckInVerdictHeading } from './use-check-in-verdict-heading';

type FocusTarget = { focus: () => void };
const Heading = ({ titleRef, text }: { titleRef: RefObject<FocusTarget | null>; text: string }) => {
  const title = useCheckInVerdictHeading(titleRef);
  return (
    <h2 ref={title} tabIndex={-1}>
      {text}
    </h2>
  );
};

it('keeps the same focus target across rerenders and clears it when the heading leaves', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  let current: FocusTarget | null = null;
  const assignments: (FocusTarget | null)[] = [];
  const titleRef: RefObject<FocusTarget | null> = {
    get current() {
      return current;
    },
    set current(value) {
      current = value;
      assignments.push(value);
    },
  };
  try {
    act(() => root.render(<Heading titleRef={titleRef} text="First verdict" />));
    const heading = host.querySelector('h2');
    if (heading === null) throw new Error('Verdict heading did not render');
    expect(titleRef.current).toBe(heading);
    act(() => root.render(<Heading titleRef={titleRef} text="Updated verdict" />));
    expect(assignments).toEqual([heading]);
    titleRef.current?.focus();
    expect(document.activeElement).toBe(heading);
    act(() => root.render(null));
    expect(titleRef.current).toBeNull();
    expect(assignments).toEqual([heading, null]);
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

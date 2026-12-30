// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { markMealRowReturn } from '../meal-row-return';
import { useAccountMealRow } from './use-account-meal-row';

const MealRowProbe = () => {
  const row = useAccountMealRow();
  return (
    <button ref={row} type="button">
      Meal naming instructions
    </button>
  );
};

it('restores the Account row focus once after returning from the editor', () => {
  const host = document.createElement('div');
  const other = document.createElement('button');
  document.body.append(other, host);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(host);

  try {
    other.focus();
    act(() => root.render(<MealRowProbe key="first visit" />));
    expect(document.activeElement).toBe(other);

    markMealRowReturn();
    act(() => root.render(<MealRowProbe key="editor return" />));
    const row = host.querySelector('button');
    expect(row).not.toBeNull();
    expect(document.activeElement).toBe(row);

    other.focus();
    act(() => root.render(<MealRowProbe key="later visit" />));
    expect(document.activeElement).toBe(other);
  } finally {
    act(() => root.unmount());
    host.remove();
    other.remove();
    vi.unstubAllGlobals();
  }
});

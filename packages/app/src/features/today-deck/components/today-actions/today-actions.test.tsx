import { createRef, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { TodayActions } from './today-actions';

vi.mock('react-native', () => ({
  View: ({
    children,
    testID,
    inert,
    'aria-hidden': hidden,
  }: {
    children?: ReactNode;
    testID?: string;
    inert?: boolean;
    'aria-hidden'?: boolean;
  }) => (
    <section data-testid={testID} inert={inert} aria-hidden={hidden}>
      {children}
    </section>
  ),
}));
vi.mock('../../../../glass-deck/gd-button/gd-button', () => ({
  GdButton: ({ label }: { label: string }) => <button type="button">{label}</button>,
}));
vi.mock('../../today-motion-style', () => ({ tr: () => ({}) }));

const row = (action: string | null, loading: boolean) =>
  renderToStaticMarkup(
    <TodayActions
      action={action}
      loading={loading}
      keySkips
      bp="phone"
      reduced
      skipRef={createRef()}
      goRef={createRef()}
      onSkip={() => undefined}
      onGo={() => undefined}
    />,
  ).split('>')[0];

describe("Today's Skip and primary row", () => {
  it('cannot be reached by the keyboard while nobody is up', () => {
    expect(row(null, false)).toContain('inert=""');
  });

  it('can be reached while a client is up, and keeps its place while the deck loads', () => {
    expect(row('Start check-in', false)).not.toContain('inert');
    expect(row(null, true)).not.toContain('inert');
  });
});

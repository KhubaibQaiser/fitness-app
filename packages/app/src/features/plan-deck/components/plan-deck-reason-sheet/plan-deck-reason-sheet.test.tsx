import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { PlanDeckReasonSheetModel } from '../../use-plan-deck-reason-sheet';

type Box = { className?: string; children?: ReactNode };
vi.mock('tamagui', () => ({
  View: ({ className, children }: Box) => <section className={className}>{children}</section>,
}));
vi.mock('../../../../glass-deck/gd-sheet/gd-sheet', () => ({
  GdSheet: ({
    open,
    title,
    hint,
    children,
  }: Box & { open: boolean; title: string; hint: string }) =>
    open ? (
      <dialog aria-label={title}>
        <small>{hint}</small>
        {children}
      </dialog>
    ) : null,
}));

const { PlanDeckReasonSheet } = await import('./plan-deck-reason-sheet');

const box = (over: Partial<PlanDeckReasonSheetModel<string>> = {}) =>
  renderToStaticMarkup(
    <PlanDeckReasonSheet
      r={{
        open: true,
        target: null,
        line: 'A snack is not added by itself for this client.',
        actLabel: 'Override and add',
        value: '',
        error: '',
        fieldRef: { current: null },
        set: () => undefined,
        ask: () => undefined,
        close: () => undefined,
        act: () => undefined,
        ...over,
      }}
    />,
  );

it('says what it is for, asks for the reason and names the act, the way back first (sheet 6)', () => {
  const h = box();
  expect(h).toContain('aria-label="This client needs your override"');
  expect(h).toContain('<small>A snack is not added by itself for this client.</small>');
  expect(h).toMatch(/<label class="fl"[^>]*>Reason <i class="req">required<\/i><\/label><textarea/);
  expect(h.indexOf('>Cancel<')).toBeLessThan(h.indexOf('>Override and add<'));
  expect(h).toContain('class="act a-go"');
});
it('shows the error under the field', () => {
  expect(box({ error: 'Too short.' })).toMatch(
    /aria-invalid="true".*role="alert">Too short\.<\/p>/,
  );
});
it('draws nothing while shut', () => {
  expect(box({ open: false })).toBe('');
});

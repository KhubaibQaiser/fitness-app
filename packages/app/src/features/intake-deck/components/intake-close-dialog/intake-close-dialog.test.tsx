import type { ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { IntakeLeave } from '../../use-intake-leave';
import { IntakeCloseDialog } from './intake-close-dialog';

const { presses } = vi.hoisted(() => ({ presses: new Map<string, () => void>() }));

vi.mock('tamagui', () => ({
  View: ({
    children,
    className,
    onPress,
    ...rest
  }: {
    children?: ReactNode;
    className?: string;
    onPress?: () => void;
    'aria-modal'?: boolean;
    role?: string;
  }): ReactElement => {
    if (className !== undefined && onPress !== undefined) presses.set(className, onPress);
    return (
      <section className={className} role={rest.role} aria-modal={rest['aria-modal']}>
        {children}
      </section>
    );
  },
}));
vi.mock('@gymos/platform', () => ({
  GlassDeckSurface: ({ children }: { children: ReactNode }) => <article>{children}</article>,
}));
vi.mock('../../../../glass-deck/gd-web-style', () => ({ gdWebStyle: () => ({}) }));
vi.mock('../../../../glass-deck/gd-failure-line/gd-failure-line', () => ({
  GdFailureLine: () => null,
}));
vi.mock('../../use-intake-close-dialog', () => ({
  useIntakeCloseDialog: () => ({ mounted: true, shown: true, titleId: 't', lineId: 'l' }),
}));

const stay = vi.fn();
const unused = vi.fn();
const leaving: IntakeLeave = {
  isAsking: true,
  busy: null,
  failure: null,
  keepRef: { current: null },
  close: unused,
  stay,
  keep: unused,
  discard: unused,
};

describe('the close question (design 5.18, shared 9.54)', () => {
  it('is a modal alert dialog, and a press on the scrim goes back to the form', () => {
    const html = renderToStaticMarkup(
      <IntakeCloseDialog leaving={leaving} name="Sara" step={2} isSigned={false} />,
    );
    expect(html).toContain('role="alertdialog" aria-modal="true"');
    presses.get('ask-s on')?.();
    expect(stay).toHaveBeenCalledTimes(1);
  });

  it('keeps both buttons where they were when Keep draft fails', () => {
    const failure = { act: 'keep', words: 'x', isUnsure: false, attempt: 1 } as const;
    const html = renderToStaticMarkup(
      <IntakeCloseDialog leaving={{ ...leaving, failure }} name="Sara" step={2} isSigned={false} />,
    );
    expect(html.match(/(?<=>)(Try again|Keep draft|Discard draft)(?=<)/g)).toEqual([
      'Try again',
      'Discard draft',
    ]);
  });
});

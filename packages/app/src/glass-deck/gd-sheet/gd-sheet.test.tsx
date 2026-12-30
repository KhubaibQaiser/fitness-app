import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

type Box = {
  role?: string;
  nativeID?: string;
  children?: ReactNode;
  'aria-hidden'?: boolean;
  'aria-modal'?: boolean;
  'aria-describedby'?: string;
};
vi.mock('react-native', () => ({
  View: ({ nativeID, children }: Box) => <section id={nativeID}>{children}</section>,
  Text: ({ nativeID, children }: Box) => <span id={nativeID}>{children}</span>,
}));
vi.mock('tamagui', () => ({
  View: ({
    role,
    children,
    'aria-hidden': hidden,
    'aria-modal': modal,
    'aria-describedby': describedBy,
  }: Box) => (
    <section role={role} aria-modal={modal} aria-hidden={hidden} aria-describedby={describedBy}>
      {children}
    </section>
  ),
}));
vi.mock('@gymos/platform', () => ({
  GlassDeckSurface: ({ children }: Box) => <aside>{children}</aside>,
}));
vi.mock('@gymos/ui', async () => ({
  ...(await import('../../../../ui/src/glass-deck/gd-sheet-spec')),
  GdIcon: () => null,
  cssBezier: () => '',
}));
vi.mock('../gd-pressable/gd-pressable', () => ({ GdPressable: () => null }));
vi.mock('./use-gd-sheet', () => ({
  useGdSheet: () => ({
    mounted: true,
    shown: true,
    titleId: 't',
    hintId: 'h',
    c: {},
    text: {},
    layout: 'phone',
    motion: { transformMs: 0, opacityMs: 0, bezier: [0, 0, 1, 1], moves: false },
  }),
}));
vi.mock('./use-gd-sheet-focus', () => ({ useGdSheetFocus: () => ({ ref: { current: null } }) }));
vi.mock('./use-gd-sheet-inert', () => ({ useGdSheetInert: () => () => undefined }));

const { GdSheet } = await import('./gd-sheet');
const html = (open: boolean, mark?: ReactNode) =>
  renderToStaticMarkup(
    <GdSheet open={open} onClose={() => undefined} title="Lunch, option C" titleMark={mark}>
      foods
    </GdSheet>,
  );

describe('GdSheet, web', () => {
  it('a sheet on its way out is no longer an open dialog', () => {
    expect(html(true)).toContain('role="dialog" aria-modal="true">');
    expect(html(false)).toContain('role="dialog" aria-modal="true" aria-hidden="true">');
  });
  it('a question is an alert dialog, described by its hint', () => {
    const asked = renderToStaticMarkup(
      <GdSheet
        open
        isQuestion
        onClose={() => undefined}
        title="Save?"
        hint={
          <>
            It was <b>82.5 kg</b>.
          </>
        }
      >
        buttons
      </GdSheet>,
    );
    expect(asked).toContain('role="alertdialog" aria-modal="true" aria-describedby="h"');
    expect(asked).toContain('<span id="h">It was <b>82.5 kg</b>.</span>');
  });
  it('a mark beside the title is part of its name', () => {
    expect(html(true, <i>New</i>)).toContain(
      '<section id="t"><span>Lunch, option C</span><i>New</i></section>',
    );
  });
});

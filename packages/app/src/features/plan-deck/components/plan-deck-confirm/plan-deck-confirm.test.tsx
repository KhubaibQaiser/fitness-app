import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { GdFailure } from '../../../../glass-deck/gd-failure-line/gd-failure-line-types';

type Box = { className?: string; children?: ReactNode; style?: object } & Record<string, unknown>;
vi.mock('tamagui', () => ({
  View: ({ className, children, style, onPress: _p, ref: _r, ...rest }: Box) => (
    <section className={className} style={style} {...rest}>
      {children}
    </section>
  ),
}));
vi.mock('@gymos/platform', () => ({
  GlassDeckSurface: ({ className, children }: Box) => (
    <aside className={className}>{children}</aside>
  ),
}));
vi.mock('@gymos/ui', () => ({
  gdFontFace: () => ({ fontFamily: 'x' }),
  GD_FAILED: 'failed',
  GD_UNSURE: 'unsure',
  GdStatusDisc: ({ mark }: { mark: string }) => <i data-mark={mark} />,
}));
vi.mock('../../use-plan-deck-confirm', () => ({
  usePlanDeckConfirm: (open: boolean) => ({
    mounted: open,
    shown: open,
    hostRef: () => undefined,
    ref: { current: null },
    keep: { current: null },
    titleId: 't',
    lineId: 'l',
  }),
}));

const { PlanDeckConfirm } = await import('./plan-deck-confirm');

const dialog = (
  over: {
    busy?: boolean;
    waits?: boolean;
    error?: string;
    open?: boolean;
    moved?: boolean;
    failure?: GdFailure;
  } = {},
) =>
  renderToStaticMarkup(
    <PlanDeckConfirm
      open={over.open ?? true}
      title="Discard draft version 2?"
      line="Version 1 stays live. The draft's changes are lost."
      error={over.error ?? ''}
      failure={over.failure ?? null}
      busy={over.busy ?? false}
      waits={over.waits ?? false}
      moved={over.moved ?? false}
      keepLabel="Keep draft"
      actLabel="Discard draft"
      busyLabel="Discarding…"
      onKeep={() => undefined}
      onAct={() => undefined}
    />,
  );

describe('the confirm dialog (shared 9.54)', () => {
  it('is an alertdialog named by its title and described by its line, the way back first', () => {
    const h = dialog();
    expect(h).toContain(
      'role="alertdialog" aria-modal="true" aria-labelledby="t" aria-describedby="l"',
    );
    expect(h.indexOf('Keep draft')).toBeLessThan(h.indexOf('Discard draft</button>'));
    expect(h).not.toContain('role="alert"');
  });
  it('busy: the act says so and the way back is off', () => {
    const h = dialog({ busy: true });
    expect(h).toContain('aria-busy="true">Discarding…</button>');
    expect(h).toContain('aria-disabled="true">Keep draft</button>');
  });
  it('waiting: only the act is off and says so', () => {
    const h = dialog({ waits: true });
    expect(h).toContain('aria-busy="true" aria-disabled="true">Checking…</button>');
    expect(h).toContain('class="act quiet">Keep draft</button>');
  });
  it('waiting on a failed read: the act stays off under the failure, and nothing says it is checking', () => {
    const h = dialog({ waits: true, error: 'The connection dropped. Try again.' });
    expect(h).toContain('role="alert">The connection dropped. Try again.</p>');
    expect(h).toContain('aria-busy="false" aria-disabled="true">Discard draft</button>');
  });
  it.each([
    [false, 'failed'],
    [true, 'unsure'],
  ])(
    'a failure takes the place of the line, and the act tries again (unsure: %s)',
    (isUnsure, mark) => {
      const h = dialog({
        failure: { words: 'The connection dropped. Try again.', isUnsure, attempt: 1 },
      });
      expect(h).toMatch(/<section[^>]* id="l" role="alert"/);
      expect(h).toContain(
        `data-mark="${mark}"></i><span>The connection dropped. Try again.</span>`,
      );
      expect(h).not.toContain('Version 1 stays live.');
      expect(h).toContain('>Try again</button>');
      expect(h).toContain('>Keep draft</button>');
    },
  );
  it('a plan changed somewhere else leaves one button, Close', () => {
    const h = dialog({ moved: true, error: 'Changed somewhere else.' });
    expect(h.match(/<button/g)).toHaveLength(1);
    expect(h).toContain('>Close</button>');
    expect(h).toContain('role="alert">Changed somewhere else.</p>');
  });
  it('draws nothing while closed', () => {
    expect(dialog({ open: false })).toBe('');
  });
});

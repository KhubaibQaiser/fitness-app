import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanReview } from './plan-deck-review';
import type { PlanDeckPublishModel } from './use-plan-deck-publish';

type Box = { className?: string; children?: ReactNode };
vi.mock('tamagui', () => ({
  View: ({ className, children, role }: Box & { role?: string }) => (
    <section className={className} role={role}>
      {children}
    </section>
  ),
  Text: ({ children }: Box) => <span>{children}</span>,
}));
vi.mock('@gymos/ui', () => ({
  GdIcon: () => null,
  gdFontFace: () => ({ fontFamily: 'x' }),
  GD_FAILED: 'failed',
  GD_UNSURE: 'unsure',
  GdStatusDisc: ({ mark }: { mark: string }) => <i data-mark={mark} />,
}));
vi.mock('../../glass-deck/gd-sheet', () => ({
  GdSheet: ({ children }: Box) => <main>{children}</main>,
}));

const { PlanDeckReviewSheet } = await import('./plan-deck-review-sheet');

const html = (review: Partial<PlanReview>, over: Partial<PlanDeckPublishModel> = {}) =>
  renderToStaticMarkup(
    <PlanDeckReviewSheet
      say={{ text: '', n: 0 }}
      p={{
        review: {
          label: 'Review and publish',
          hint: '',
          blocked: null,
          rows: [{ label: 'Options in range', value: '7 of 8' }],
          outside: 'Publish with 1 option outside the range',
          publish: 'Publish version 2',
          published: '',
          ...review,
        },
        keep: { current: null },
        open: true,
        failure: null,
        unsaved: 0,
        unsure: 0,
        ticks: { of: null, outside: false, reviewed: false },
        ready: false,
        waiting: false,
        stale: false,
        busy: false,
        show: () => undefined,
        close: () => undefined,
        hide: vi.fn(),
        tickOutside: () => undefined,
        tickReviewed: () => undefined,
        act: () => undefined,
        reread: () => undefined,
        ...over,
      }}
    />,
  );

const DROPPED = { words: 'The connection dropped. Try again.', isUnsure: false, attempt: 1 };

describe('the review sheet (5.9)', () => {
  it('two required boxes, and a publish button that waits for them', () => {
    const out = html({});
    expect(out.match(/type="checkbox" aria-required="true"/g)).toHaveLength(2);
    expect(out).toContain('aria-disabled="true">Publish version 2');
    expect(html({}, { ready: true })).not.toContain('aria-disabled="true">Publish version 2');
  });
  it('with an allergen there are no boxes and no publish button', () => {
    const out = html({ blocked: '1 option contains peanut.' });
    expect(out).toContain('1 option contains peanut.');
    expect(out).not.toContain('checkbox');
    expect(out).not.toContain('Publish version 2');
  });
  it('says what failed and which edits are not saved', () => {
    const out = html({}, { unsaved: 1, failure: DROPPED });
    expect(out).toContain(
      'role="alert"><i data-mark="failed"></i><span>The connection dropped. Try again.</span>',
    );
    expect(out).toContain('>Try again</button>');
    expect(out).not.toContain('Publish version 2');
    expect(out).toContain('1 change isn&#x27;t saved, so it won&#x27;t be published.');
  });
  it('nobody knows whether it was published: an amber line, and the button does not offer a repeat', () => {
    const out = html({}, { ready: true, failure: { ...DROPPED, isUnsure: true } });
    expect(out).toContain('data-mark="unsure"');
    expect(out).toContain('>Publish version 2</button>');
    expect(out).not.toContain('>Try again</button>');
  });
  it('while the plan is being checked, the publish button is marked as off', () => {
    expect(html({}, { ready: true, waiting: true })).toContain('aria-disabled="true">Checking…');
  });
  it('when the plan could not be read again: one line with Try again, and publish is off (Review K, 646-2)', () => {
    const out = html({}, { stale: true, failure: DROPPED });
    expect(out).toContain('read again. Saved changes are kept.');
    expect(out).toContain('>Try again</button>');
    expect(out).not.toContain('The connection dropped');
    expect(out).toContain('aria-disabled="true">Publish version 2');
  });
  it('a change with no clear answer is never said to be left out', () => {
    expect(html({}, { unsaved: 1 })).toContain(
      "1 change isn't saved, so it won't be published.".replace(/'/g, '&#x27;'),
    );
    const out = html({}, { unsure: 1 });
    expect(out).toContain('1 change may not be saved. Check it before you publish.');
    expect(out).not.toContain('published.</p>');
  });
});

import type { ComponentProps, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { INTAKE_CONSENT_TEXT } from '@gymos/core';
import { blankIntake } from '../../intake-values';
import { IntakeSignature } from './intake-signature';

vi.mock('../../../../glass-deck/gd-well-section/gd-well-section', () => ({
  GdWellSection: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('../intake-icon', () => ({ IntakeIcon: () => null }));
vi.mock('../../use-intake-signature', () => ({
  useIntakeSignature: () => ({ canvasProps: {}, clear: () => undefined }),
}));

const model: ComponentProps<typeof IntakeSignature>['m'] = {
  values: { ...blankIntake(), name: 'Adnan Demo' },
  errors: {},
  target: () => () => undefined,
  signPad: () => undefined,
  creation: { signedStrokes: () => [] },
};

describe('the signature step (design 5.14)', () => {
  const html = renderToStaticMarkup(<IntakeSignature m={model} />);

  it('shows the consent sentence before the pad', () => {
    expect(html).toContain(INTAKE_CONSENT_TEXT);
    expect(html.indexOf(INTAKE_CONSENT_TEXT)).toBeLessThan(html.indexOf('role="img"'));
  });

  it('reads the sentence out with the pad', () => {
    const [, id = ''] = /<p id="([^"]+)"/.exec(html) ?? [];
    const [, described = ''] = /aria-describedby="([^"]+)"/.exec(html) ?? [];
    expect(id).not.toBe('');
    expect(described.split(' ')).toContain(id);
  });
});

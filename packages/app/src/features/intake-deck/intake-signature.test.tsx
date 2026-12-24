import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { INTAKE_CONSENT_TEXT } from '@gymos/core';
import { IntakeSignature } from './intake-signature';
import { blankIntake } from './intake-values';
import type { IntakeModel } from './use-intake-screen';

vi.mock('../../glass-deck/gd-well-section', () => ({
  GdWellSection: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('./intake-icon', () => ({ IntakeIcon: () => null }));
vi.mock('./use-intake-signature', () => ({
  useIntakeSignature: () => ({ canvasProps: {}, clear: () => undefined }),
}));

const model: Pick<IntakeModel, 'values' | 'errors' | 'target'> = {
  values: { ...blankIntake('cm'), name: 'Adnan Demo' },
  errors: {},
  target: () => () => undefined,
};

describe('the signature step (design 5.14)', () => {
  const html = renderToStaticMarkup(<IntakeSignature m={model as IntakeModel} />);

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

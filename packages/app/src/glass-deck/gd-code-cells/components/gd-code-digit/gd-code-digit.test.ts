import { isValidElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Text: 'Text' }));
vi.mock('../../../gd-text', () => ({ gdText: () => ({}) }));
vi.mock('./use-gd-digit-arrive', () => ({ useGdDigitArrive: () => ({ current: null }) }));
vi.mock('../../../use-gd-form-colors', () => ({ useGdFormColors: () => ({ c: { ink: 'ink' } }) }));

describe('a code digit (web, doc 9.13, 9.10)', () => {
  it('marks itself secret, so the leaving copy of the panel empties it', async () => {
    const { GdCodeDigit } = await import('./gd-code-digit');
    const el = GdCodeDigit({ digit: '7', arrive: false, delayMs: 0 });
    if (!isValidElement<Record<string, unknown>>(el)) throw new Error('Expected a code digit');
    expect(el.props.dataSet).toEqual({ gdSecret: 'true' });
    expect(el.props.children).toBe('7');
  });
});

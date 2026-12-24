import { describe, expect, it } from 'vitest';
import { checkInConfirmWords } from './check-in-confirm-words';

const KG = { weight: 'kg', length: 'cm' } as const;
const LB = { weight: 'lb', length: 'in' } as const;
const last = { kg: 83.1, date: '2026-11-30', start: false };
const start = { kg: 85, date: '2026-11-02', start: true };
const words = (weight: string, over: Partial<Parameters<typeof checkInConfirmWords>[0]> = {}) => {
  const w = checkInConfirmWords({
    weight,
    ref: last,
    saved: undefined,
    units: KG,
    first: 'Sana',
    ...over,
  });
  const flat = (p: { before: string; bold: string; after: string } | null) =>
    p === null ? null : `${p.before}[${p.bold}]${p.after}`.replaceAll('\u00a0', ' ');
  return {
    title: w.title.replaceAll('\u00a0', ' '),
    lead: flat(w.lead),
    tail: w.tail,
    note: flat(w.note),
  };
};
const USES = 'The verdict and the next plan use this weight.';
const REPLACES = "Re-running replaces this verdict. The plan isn't changed unless you apply again.";

describe('what the confirmation says (5.11.1)', () => {
  it('a usual weight', () => {
    expect(words('82.5')).toEqual({
      title: 'Save 82.5 kg for Sana?',
      lead: '[−0.6 kg] since Mon 30 Nov.',
      tail: USES,
      note: null,
    });
  });

  it('no change', () => {
    expect(words('83.1')).toEqual({
      title: 'Save 83.1 kg for Sana?',
      lead: '[No change] since Mon 30 Nov.',
      tail: USES,
      note: null,
    });
  });

  it('a first weigh-in', () => {
    expect(words('84.4', { ref: start })).toEqual({
      title: 'Save 84.4 kg for Sana?',
      lead: '[−0.6 kg] since the start, Mon 2 Nov.',
      tail: USES,
      note: null,
    });
  });

  it('an unusual weight: the change moves into the note', () => {
    expect(words('38.1')).toEqual({
      title: 'Save 38.1 kg for Sana?',
      lead: null,
      tail: USES,
      note: '[−45 kg] since Mon 30 Nov. That is more than 5% away from the last weight.',
    });
  });

  it('Edit inputs, the weight changed', () => {
    expect(words('82.9', { saved: 82.5 })).toEqual({
      title: 'Save 82.9 kg for Sana?',
      lead: 'It was [82.5 kg].',
      tail: REPLACES,
      note: null,
    });
  });

  it('Edit inputs, the weight not changed', () => {
    expect(words('82.5', { saved: 82.5 })).toEqual({
      title: 'Save and re-run for Sana?',
      lead: 'The weight stays [82.5 kg].',
      tail: REPLACES,
      note: null,
    });
  });

  it('Edit inputs, an unusual weight only when it changed', () => {
    expect(words('38.1', { saved: 82.5 })).toMatchObject({
      lead: 'It was [82.5 kg].',
      note: '[−45 kg] since Mon 30 Nov. That is more than 5% away from the last weight.',
    });
    expect(words('38.1', { saved: 38.1 }).note).toBeNull();
  });

  it('names the weight that is sent, with every decimal typed', () => {
    expect(words('82.55').title).toBe('Save 82.55 kg for Sana?');
    expect(words('82,55').title).toBe('Save 82.55 kg for Sana?');
    expect(words('181.95', { units: LB }).title).toBe('Save 181.95 lb for Sana?');
    expect(words('82.54', { saved: 82.5 })).toMatchObject({
      title: 'Save 82.54 kg for Sana?',
      lead: 'It was [82.5 kg].',
    });
  });

  it('Edit inputs, left as it opened, whatever is stored behind it', () => {
    expect(words('82.5', { saved: 82.54 })).toMatchObject({
      title: 'Save and re-run for Sana?',
      lead: 'The weight stays [82.5 kg].',
    });
    expect(words('181.9', { saved: 82.5, units: LB }).title).toBe('Save and re-run for Sana?');
  });

  it('in pounds, and with nothing to compare', () => {
    expect(words('181.9', { units: LB }).title).toBe('Save 181.9 lb for Sana?');
    expect(words('82.5', { ref: null })).toMatchObject({ lead: null, tail: USES, note: null });
  });
});

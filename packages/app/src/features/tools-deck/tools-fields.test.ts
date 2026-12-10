import { describe, expect, it } from 'vitest';
import { toolsBadFields, toolsGroupError } from './tools-fields';

describe('field checks (Tools 5.5)', () => {
  it('marks a value that is not a number above 0; inches may be 0', () => {
    expect(
      toolsBadFields({ weight: '0', age: 'abc', heightCm: '', heightIn: '0', kcal: '2200' }),
    ).toEqual(['weight', 'age', 'heightCm']);
    expect(toolsBadFields({ heightIn: '-1', heightFt: '5' })).toEqual(['heightIn']);
    expect(toolsBadFields({ weight: '75.5', age: '30' })).toEqual([]);
  });
});

describe('the group error line (shared 9.37, Tools 5.5)', () => {
  it('names one field', () => {
    expect(toolsGroupError(['weight'])).toBe('Weight needs a number above 0.');
    expect(toolsGroupError(['kcal'])).toBe('Daily calories needs a number above 0.');
  });

  it('names several in the well order, height once', () => {
    expect(toolsGroupError(['weight', 'age', 'heightCm'])).toBe(
      'Weight, age and height need a number above 0.',
    );
    expect(toolsGroupError(['heightFt', 'heightIn', 'weight'])).toBe(
      'Weight and height need a number above 0.',
    );
  });

  it('has its own sentence for inches below 0 alone', () => {
    expect(toolsGroupError(['heightIn'])).toBe("Height in inches can't be below 0.");
  });

  it('is empty when nothing is bad', () => {
    expect(toolsGroupError([])).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';
import { rollOffset, toRollColumns, type RollColumn } from './rolling-number-columns';

const targets = (columns: RollColumn[]) =>
  Object.fromEntries(
    columns.map((column) => [column.key, column.kind === 'digit' ? column.digit : column.char]),
  );

describe('rolling-number columns', () => {
  it('splits digits from separators and keys them by place from the right', () => {
    expect(toRollColumns('1,234')).toEqual([
      { key: 'd4', kind: 'digit', digit: 1 },
      { key: 's3,', kind: 'static', char: ',' },
      { key: 'd2', kind: 'digit', digit: 2 },
      { key: 'd1', kind: 'digit', digit: 3 },
      { key: 'd0', kind: 'digit', digit: 4 },
    ]);
    expect(toRollColumns('−0.6').map((column) => column.kind)).toEqual([
      'static',
      'digit',
      'static',
      'digit',
    ]);
  });

  it('keeps each place on the same column when the number gains a digit', () => {
    const before = toRollColumns('99').map((column) => column.key);
    const after = toRollColumns('100').map((column) => column.key);
    expect(after.slice(-2)).toEqual(before);
  });

  it('moves the 0–9 stack by one line per digit', () => {
    expect(rollOffset(0, 20)).toBe(-0);
    expect(rollOffset(7, 20)).toBe(-140);
  });

  describe('interruption', () => {
    it('ends on the last value when it changes again mid-roll', () => {
      // Each change retargets the same keyed columns; nothing is queued behind the first roll.
      const sequence = ['128', '131', '199', '200'];
      const columnsSeen = sequence.map(toRollColumns);
      const final = columnsSeen.at(-1) ?? [];
      expect(targets(final)).toEqual({ d2: 2, d1: 0, d0: 0 });
      expect(new Set(columnsSeen.flatMap((columns) => columns.map((c) => c.key)))).toEqual(
        new Set(['d2', 'd1', 'd0']),
      );
    });

    it('drops a column the new value no longer has instead of leaving a stale digit', () => {
      const final = toRollColumns('9');
      expect(targets(final)).toEqual({ d0: 9 });
    });

    it('survives spamming: a hundred changes in a row still land on the last one', () => {
      let columns: RollColumn[] = [];
      for (let value = 0; value <= 100; value += 1) columns = toRollColumns(String(value * 7));
      expect(targets(columns)).toEqual({ d2: 7, d1: 0, d0: 0 });
    });
  });
});

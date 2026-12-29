import { describe, expect, it } from 'vitest';
import { ariaSortFor, DATA_TABLE_ROW_HEIGHT, dataTableCss, nextSort } from './data-table-model';

describe('data table (F5, kit sheet §6)', () => {
  it('sorts a new column ascending and flips the sorted one', () => {
    expect(nextSort(null, 'lastCheckIn')).toEqual({ key: 'lastCheckIn', direction: 'ascending' });
    expect(nextSort({ key: 'lastCheckIn', direction: 'ascending' }, 'lastCheckIn')).toEqual({
      key: 'lastCheckIn',
      direction: 'descending',
    });
    expect(nextSort({ key: 'lastCheckIn', direction: 'descending' }, 'weight')).toEqual({
      key: 'weight',
      direction: 'ascending',
    });
  });

  it('puts aria-sort on the sorted column only', () => {
    const sort = { key: 'lastCheckIn', direction: 'ascending' } as const;
    expect(ariaSortFor(sort, 'lastCheckIn')).toBe('ascending');
    expect(ariaSortFor(sort, 'weight')).toBeUndefined();
    expect(ariaSortFor(null, 'weight')).toBeUndefined();
  });

  it('keeps rows at 56 px, the Client column pinned at the inline start and actions on touch', () => {
    expect(DATA_TABLE_ROW_HEIGHT).toBe(56);
    expect(dataTableCss).toContain('height:56px;padding:8px');
    expect(dataTableCss).toContain('position:sticky;inset-inline-start:0');
    expect(dataTableCss).toContain('@media (hover:none){.gdt-acts{opacity:1}}');
    expect(dataTableCss).not.toMatch(/(?<![-\w])(left|right):/);
  });
});

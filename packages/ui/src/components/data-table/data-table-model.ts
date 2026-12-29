import type { ReactNode } from 'react';

/** Fixed row height (O66), shared by data rows and skeleton rows, so S03 can virtualise by index. */
export const DATA_TABLE_ROW_HEIGHT = 56;

export type DataTableSort = { key: string; direction: 'ascending' | 'descending' } | null;

export type DataTableColumn<Row> = {
  key: string;
  header: string;
  /** Set width in px; the loading skeleton uses the same widths. */
  width: number;
  sortable?: boolean;
  align?: 'start' | 'end';
  render: (row: Row) => ReactNode;
};

/** A press on a header: a new column sorts ascending, the sorted one flips. */
export const nextSort = (current: DataTableSort, key: string): DataTableSort =>
  current?.key === key
    ? { key, direction: current.direction === 'ascending' ? 'descending' : 'ascending' }
    : { key, direction: 'ascending' };

/** Only the sorted column carries `aria-sort` (kit sheet §6). */
export const ariaSortFor = (
  sort: DataTableSort,
  key: string,
): 'ascending' | 'descending' | undefined => (sort?.key === key ? sort.direction : undefined);

/** Static rules (perf: no per-row Tamagui style resolution); colours are the theme's CSS variables. */
export const dataTableCss = [
  '.gdt-frame{position:relative;overflow:auto;border:1px solid var(--borderSubtle);border-radius:14px;background:var(--bgSurface)}',
  '.gdt-frame:focus-visible{outline:2px solid var(--focusRing);outline-offset:-2px}',
  '.gdt{border-collapse:separate;border-spacing:0;table-layout:fixed;width:max-content;min-width:100%;color:var(--fgPrimary);font-size:14px;line-height:20px}',
  `.gdt th,.gdt td{box-sizing:border-box;height:${String(DATA_TABLE_ROW_HEIGHT)}px;padding:8px;text-align:start;border-bottom:1px solid var(--borderSubtle);background:var(--bgSurface);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`,
  '.gdt td[data-align=end],.gdt th[data-align=end]{text-align:end}',
  '.gdt thead th{position:sticky;top:0;z-index:2;font-size:13px;line-height:16px;font-weight:600;color:var(--fgSecondary)}',
  '.gdt th:first-child,.gdt td:first-child{position:sticky;inset-inline-start:0;z-index:1}',
  '.gdt thead th:first-child{z-index:3}',
  '.gdt tbody tr[data-row]{cursor:pointer}',
  '.gdt tbody tr[data-row]:hover td,.gdt tbody tr[data-row]:focus-within td{background:var(--bgHover)}',
  '.gdt-sort{display:inline-flex;align-items:center;gap:4px;min-height:44px;margin:-8px 0;padding:0 4px;border:0;border-radius:6px;background:transparent;font:inherit;color:inherit;cursor:pointer}',
  '.gdt-sort:focus-visible{outline:2px solid var(--focusRing);outline-offset:-2px}',
  '.gdt th[aria-sort] .gdt-sort{color:var(--fgPrimary)}',
  '.gdt-acts{display:flex;gap:8px;justify-content:flex-end;opacity:0}',
  '.gdt tr:hover .gdt-acts,.gdt tr:focus-within .gdt-acts{opacity:1}',
  '@media (hover:none){.gdt-acts{opacity:1}}',
  '.gdt tr:hover .gdt-acts :is(a,button),.gdt tr:focus-within .gdt-acts :is(a,button){border-color:var(--borderControlStrong)}',
  '.gdt-sk{display:block;width:70%;height:12px;border-radius:6px;background:var(--bgHover)}',
  '.gdt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}',
].join('');

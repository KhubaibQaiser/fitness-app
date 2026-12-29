'use client';

import { useId, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from '../form-icons';
import {
  ariaSortFor,
  dataTableCss,
  nextSort,
  type DataTableColumn,
  type DataTableSort,
} from './data-table-model';

type DataTableProps<Row> = {
  /** Names the table: "Clients, 8 of 14, sorted by last check-in, oldest first". */
  caption: string;
  /** Names the scrolling frame: "Roster table". */
  regionLabel: string;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  sort: DataTableSort;
  onSortChange: (sort: DataTableSort) => void;
  /** A press anywhere on the row that isn't a link or button (the name is the row's own link). */
  onRowPress?: (row: Row) => void;
  /** Links on the hovered or focused row, always shown on touch: "Check-in, Demo client 22". */
  quickActions?: (row: Row) => ReactNode;
  loading?: boolean;
  loadingLabel?: string;
  skeletonRows?: number;
  /** The empty or error slot (section 4's), drawn inside the frame under the header. */
  emptyState?: ReactNode;
  maxHeight?: number;
};

const ACTIONS_WIDTH = 220;

// An element adopted from another document can retain its original realm's prototype.
const hasClosest = (target: EventTarget): target is EventTarget & Pick<Element, 'closest'> =>
  'closest' in target && typeof target.closest === 'function';

/**
 * Web data table (kit sheet §6): sticky header, sortable columns with `aria-sort`, fixed 56 px rows and
 * set column widths shared by the skeleton, 8 px cells, a Client column that stays put while the rest
 * scrolls, and quick actions on the hovered or focused row. Phones use list rows instead.
 */
export const DataTable = <Row,>({
  caption,
  regionLabel,
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  onRowPress,
  quickActions,
  loading = false,
  loadingLabel = 'Loading',
  skeletonRows = 8,
  emptyState,
  maxHeight = 640,
}: DataTableProps<Row>) => {
  const captionId = useId();
  const span = columns.length + (quickActions ? 1 : 0);
  return (
    <div
      className="gdt-frame"
      role="region"
      aria-label={regionLabel}
      aria-busy={loading || undefined}
      tabIndex={0}
      style={{ maxHeight }}
    >
      <style href="gymos-data-table" precedence="default">
        {dataTableCss}
      </style>
      {loading ? (
        <span className="gdt-sr" role="status">
          {loadingLabel}
        </span>
      ) : null}
      <table className="gdt" aria-labelledby={captionId}>
        <caption id={captionId} className="gdt-sr">
          {caption}
        </caption>
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
          {quickActions ? <col style={{ width: ACTIONS_WIDTH }} /> : null}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => {
              const direction = ariaSortFor(sort, column.key);
              return (
                <th key={column.key} scope="col" aria-sort={direction} data-align={column.align}>
                  {column.sortable ? (
                    <button
                      type="button"
                      className="gdt-sort"
                      onClick={() => onSortChange(nextSort(sort, column.key))}
                    >
                      {column.header}
                      {direction === 'ascending' ? (
                        <ArrowUp size={14} color="fgPrimary" />
                      ) : direction === 'descending' ? (
                        <ArrowDown size={14} color="fgPrimary" />
                      ) : null}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
            {quickActions ? (
              <th scope="col" data-align="end">
                Quick actions
              </th>
            ) : null}
          </tr>
        </thead>
        {loading ? (
          <tbody aria-hidden>
            {Array.from({ length: skeletonRows }, (_, i) => (
              <tr key={i}>
                {Array.from({ length: span }, (__, j) => (
                  <td key={j}>
                    <span className="gdt-sk" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ) : rows.length === 0 ? (
          <tbody>
            <tr>
              <td colSpan={span} style={{ height: 'auto', whiteSpace: 'normal' }}>
                {emptyState}
              </td>
            </tr>
          </tbody>
        ) : (
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                data-row=""
                onClick={(event) => {
                  const target = event.target;
                  if (onRowPress && hasClosest(target) && target.closest('a,button') === null)
                    onRowPress(row);
                }}
              >
                {columns.map((column) => (
                  <td key={column.key} data-align={column.align}>
                    {column.render(row)}
                  </td>
                ))}
                {quickActions ? (
                  <td data-align="end">
                    <span className="gdt-acts">{quickActions(row)}</span>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        )}
      </table>
    </div>
  );
};

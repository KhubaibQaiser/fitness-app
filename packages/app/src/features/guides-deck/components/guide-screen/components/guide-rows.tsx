import type { GuideRow } from '../../../guide-types';

export const GuideRows = ({ rows }: { rows: readonly GuideRow[] }) => (
  <ul className="kv">
    {rows.map((row) => (
      <li key={row.label}>
        <span>
          {row.label}
          {row.small === undefined ? null : <small>{row.small}</small>}
        </span>
        {row.value === undefined ? null : <b>{row.value}</b>}
      </li>
    ))}
  </ul>
);

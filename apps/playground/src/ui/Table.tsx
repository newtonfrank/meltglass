import type { ReactNode } from 'react';

/** A table whose rows become labelled blocks when there is no room for columns. The first column names the row. */
export function Table({ label, head, rows }: { label: string; head: readonly string[]; rows: readonly (readonly ReactNode[])[] }) {
  return (
    <div className={`table ${head.length > 3 ? 'table-wide' : ''}`} tabIndex={0} role="region" aria-label={label}>
      <table>
        <thead><tr>{head.map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
        <tbody>
          {rows.map(([name, ...cells], row) => (
            <tr key={row}>
              <th scope="row">{name}</th>
              {cells.map((cell, i) => <td key={i}><span className="table-label" aria-hidden>{head[i + 1]}</span><span>{cell}</span></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

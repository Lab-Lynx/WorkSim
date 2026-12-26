import type { ReactNode } from 'react';

/** A table with the same look on every admin page. It scrolls inside itself on a phone. */
export default function AdminTable({
  caption,
  columns,
  children,
}: {
  caption: string;
  columns: string[];
  children: ReactNode;
}): React.JSX.Element {
  return (
    // The box can scroll, so it must be reachable with the keyboard.
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="overflow-x-auto rounded-xl border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table className="w-full text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_th]:px-4 [&_th]:py-3">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-border text-xs whitespace-nowrap text-muted-foreground">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

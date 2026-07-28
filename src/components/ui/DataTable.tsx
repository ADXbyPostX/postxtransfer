import { cn } from "@/lib/cn";

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  /** Applied to both the header cell and the body cells. */
  className?: string;
};

/**
 * Server-renderable table. Wide tables scroll inside their own container so a
 * long DCP name never forces the page to scroll sideways.
 */
export function DataTable<T>({
  columns,
  rows,
  getKey,
  empty,
  className = "",
}: {
  columns: Column<T>[];
  rows: T[];
  getKey: (row: T) => string;
  empty?: React.ReactNode;
  className?: string;
}) {
  if (rows.length === 0 && empty) return <>{empty}</>;

  return (
    <div
      className={cn(
        "overflow-x-auto rounded-xl border border-line bg-surface shadow-card",
        className,
      )}
    >
      <table className="w-full min-w-[40rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line bg-raised/50">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  "px-4 py-2.5 text-left font-mono text-[10px] font-normal uppercase tracking-[0.15em] text-faint",
                  c.className,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={getKey(row)}
              className="border-b border-line transition-colors duration-150 last:border-b-0 hover:bg-raised/40"
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn("px-4 py-3 align-middle", c.className)}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import type { TableCell, TableChartSpec } from "@/types/api";
import { formatValue } from "@/features/chat/charts/text";

function cellText(cell: TableCell): string {
  if (cell === null) return "";
  return typeof cell === "number" ? formatValue(cell) : cell;
}

/**
 * A spec table as a semantic HTML table. Cells are text nodes only. Numeric
 * columns align to the end edge (logical, so they mirror under RTL) with tabular
 * figures; text wraps. The wrapper scrolls horizontally when the columns cannot
 * fit a narrow screen. Nothing is truncated: the backend caps rows at 15.
 */
export function TableChart({ spec }: { spec: TableChartSpec }) {
  const numeric = spec.columns.map(
    (_, c) => spec.rows.some((r) => typeof r[c] === "number") && spec.rows.every((r) => r[c] === null || typeof r[c] === "number"),
  );
  return (
    <div className="w-full overflow-x-auto">
      <table className="min-w-full border-collapse text-[13px] leading-5 text-on-surface">
        <thead>
          <tr className="border-b border-outline">
            {spec.columns.map((col, c) => (
              <th
                key={c}
                scope="col"
                className={`px-sm py-xs font-semibold text-on-surface-variant align-bottom ${
                  numeric[c] ? "text-end whitespace-nowrap" : "text-start min-w-[7rem]"
                }`}
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {spec.rows.map((row, r) => (
            <tr key={r} className="border-b border-outline-variant last:border-b-0">
              {row.map((cell, c) => (
                <td
                  key={c}
                  className={`px-sm py-xs align-top ${
                    typeof cell === "number" || numeric[c]
                      ? "text-end tabular-nums whitespace-nowrap"
                      : "text-start break-words"
                  }`}
                >
                  {cellText(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

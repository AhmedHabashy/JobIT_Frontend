import { useState } from "react";
import { ChartRenderer } from "@/features/chat/charts/ChartRenderer";
import { validateSpec } from "@/features/chat/charts/validateSpec";
import type { Chart } from "@/types/api";
import { ALL_CASES } from "@/dev/galleryCases";

const WIDTHS = [360, 600, 1000] as const;

/**
 * DEV ONLY: `/__charts`. Renders every chart-spec fixture (valid and invalid) and
 * the extra stress cases at several container widths, labelled with the fixture
 * file name, for visual review. Mounted only when `import.meta.env.DEV`, so the
 * production build drops it.
 */
export default function ChartGallery() {
  const [widths, setWidths] = useState<number[]>([...WIDTHS]);
  const [filter, setFilter] = useState("");
  const cases = ALL_CASES.filter((c) => c.name.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="min-h-full bg-surface p-md text-on-surface" dir="ltr">
      <h1 className="text-[22px] font-bold">Chart spec v1 gallery</h1>
      <p className="mb-sm text-[13px] text-on-surface-variant">
        {cases.length} of {ALL_CASES.length} cases. Container widths are exact; each chart measures its box like it does in
        a chat message.
      </p>
      <div className="mb-md flex flex-wrap items-center gap-sm text-[13px]">
        <input
          className="rounded border border-outline-variant px-xs py-[2px]"
          placeholder="filter by name"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {[320, ...WIDTHS, 1200].map((w) => (
          <label key={w} className="flex items-center gap-[4px]">
            <input
              type="checkbox"
              checked={widths.includes(w)}
              onChange={(e) =>
                setWidths((ws) => (e.target.checked ? [...ws, w].sort((a, b) => a - b) : ws.filter((x) => x !== w)))
              }
            />
            {w}px
          </label>
        ))}
      </div>
      {cases.map((c) => {
        const ok = validateSpec(c.payload) !== null;
        return (
          <section key={c.name} className="mb-lg border-t border-outline-variant pt-sm" data-case={c.name}>
            <h2 className="mb-xs font-mono text-[14px] font-bold">
              {c.name}{" "}
              <span className={ok === c.valid ? "text-secondary" : "text-error"}>
                [{c.valid ? "valid" : "invalid"} fixture · validator: {ok ? "accepts" : "rejects"}]
              </span>
            </h2>
            <div className="flex flex-wrap items-start gap-md">
              {widths.map((w) => (
                <div key={w} style={{ width: w }} className="shrink-0">
                  <p className="mb-[2px] font-mono text-[11px] text-on-surface-variant">{w}px</p>
                  <ChartRenderer chart={c.payload as Chart} />
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

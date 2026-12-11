import { useMemo, useState } from "react";
import type { SliceChartSpec } from "@/types/api";
import { layoutSlices, SLICE_NARROW_PX, type SliceView } from "@/features/chat/charts/sliceLayout";
import { formatValue } from "@/features/chat/charts/text";

/**
 * `pie` and `donut`: React SVG arcs from d3-shape, an HTML legend with each
 * slice's share of the total, and a tooltip (value and share) on hover or
 * keyboard focus. A 2px surface-coloured stroke separates touching slices.
 */
export default function SliceChart({ spec, width, rtl }: { spec: SliceChartSpec; width: number; rtl: boolean }) {
  const narrow = width < SLICE_NARROW_PX;
  const size = Math.max(140, Math.min(narrow ? width - 24 : 240, 240));
  const slices = useMemo(() => layoutSlices(spec, size, rtl), [spec, size, rtl]);
  const [active, setActive] = useState<number | null>(null);
  const activeSlice = active === null ? null : slices[active] ?? null;
  const describe = (s: SliceView) => `${s.label}: ${formatValue(s.value)} (${formatValue(s.share)}%)`;

  return (
    <div className={`flex items-center justify-center gap-md px-xs py-sm ${narrow ? "flex-col" : "flex-row"}`}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          className="jobit-chart-svg block"
          viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
          width={size}
          height={size}
          role="img"
          aria-label={spec.title || undefined}
          style={{ direction: "ltr" }}
        >
          {slices.map((s) => (
            <path
              key={s.index}
              data-slice={s.index}
              d={s.path}
              fill={s.color}
              stroke="#ffffff"
              strokeWidth={2}
              opacity={active === null || active === s.index ? 1 : 0.45}
              tabIndex={0}
              aria-label={describe(s)}
              onMouseEnter={() => setActive(s.index)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(s.index)}
              onBlur={() => setActive(null)}
              style={{ outline: "none", cursor: "default" }}
            >
              <title>{describe(s)}</title>
            </path>
          ))}
        </svg>
        {activeSlice ? (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-10 max-w-[200px] -translate-x-1/2 -translate-y-full rounded-md border border-outline-variant bg-surface-container-lowest px-sm py-xs text-[12px] leading-4 text-on-surface shadow-md"
            style={{ left: size / 2 + activeSlice.centroid[0], top: size / 2 + activeSlice.centroid[1] - 6 }}
          >
            <p className="font-semibold break-words">{activeSlice.label}</p>
            <p className="tabular-nums text-on-surface-variant">
              {formatValue(activeSlice.value)} · {formatValue(activeSlice.share)}%
            </p>
          </div>
        ) : null}
      </div>
      <ul className={`min-w-0 space-y-xs text-[13px] leading-5 ${narrow ? "w-full max-w-[260px]" : "max-w-[320px]"}`}>
        {slices.map((s) => (
          <li
            key={s.index}
            data-legend={s.index}
            className={`flex items-start gap-xs rounded px-xs ${active === s.index ? "bg-surface-container" : ""}`}
            onMouseEnter={() => setActive(s.index)}
            onMouseLeave={() => setActive(null)}
          >
            <span aria-hidden="true" className="mt-[4px] inline-block h-[12px] w-[12px] shrink-0 rounded-[3px]" style={{ background: s.color }} />
            <span className="min-w-0 flex-1 break-words text-on-surface">{s.label}</span>
            <span className="shrink-0 tabular-nums text-on-surface-variant">{formatValue(s.share)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

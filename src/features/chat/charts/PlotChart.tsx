import { useLayoutEffect, useMemo, useRef } from "react";
import * as Plot from "@observablehq/plot";
import type { CategoryChartSpec } from "@/types/api";
import { buildCategoryPlot } from "@/features/chat/charts/plotOptions";

/**
 * `bar`, `horizontal_bar` and `line`, drawn by Observable Plot. Lazily loaded:
 * Plot (and the d3 modules it uses) stay out of the main bundle.
 *
 * Plot writes every string with `.text()`, so spec labels can never become
 * markup. Options are built by the pure `buildCategoryPlot`.
 */
export default function PlotChart({ spec, width, rtl }: { spec: CategoryChartSpec; width: number; rtl: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const built = useMemo(() => buildCategoryPlot(spec, width, rtl), [spec, width, rtl]);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const figure = Plot.plot({ ...built.options, document: host.ownerDocument });
    figure.setAttribute("role", "img");
    if (spec.title) figure.setAttribute("aria-label", spec.title);
    host.replaceChildren(figure);
    return () => figure.remove();
  }, [built, spec.title]);

  return <div ref={hostRef} className="w-full" data-plot-host="" />;
}

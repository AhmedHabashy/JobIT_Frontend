import { arc, pie, type PieArcDatum } from "d3-shape";
import type { ChartPoint, SliceChartSpec } from "@/types/api";
import { categoricalColor } from "@/features/chat/charts/palette";

export const SLICE_NARROW_PX = 480;

export interface SliceView {
  index: number;
  label: string;
  value: number;
  share: number; // 0..100
  color: string;
  path: string;
  centroid: [number, number];
}

/**
 * Pure geometry for a pie or donut of diameter `size`, centred on (0, 0). Slices
 * run clockwise from twelve o'clock in display order, counter-clockwise when `rtl`.
 */
export function layoutSlices(spec: SliceChartSpec, size: number, rtl: boolean): SliceView[] {
  const total = spec.slices.reduce((s, p) => s + p.value, 0);
  const r = size / 2 - 2;
  const inner = spec.type === "donut" ? r * 0.58 : 0;
  const arcs = pie<ChartPoint>()
    .value((d) => d.value)
    .sort(null)
    .startAngle(0)
    .endAngle(rtl ? -2 * Math.PI : 2 * Math.PI)(spec.slices);
  const gen = arc<PieArcDatum<ChartPoint>>()
    .innerRadius(inner)
    .outerRadius(r)
    .cornerRadius(spec.slices.length > 1 ? 2 : 0);
  const labelArc = arc<PieArcDatum<ChartPoint>>()
    .innerRadius(inner ? (inner + r) / 2 : r * 0.6)
    .outerRadius(inner ? (inner + r) / 2 : r * 0.6);
  return arcs.map((a, i) => ({
    index: i,
    label: a.data.label,
    value: a.data.value,
    share: total > 0 ? (a.data.value / total) * 100 : 0,
    color: categoricalColor(i),
    path: gen(a) ?? "",
    centroid: labelArc.centroid(a),
  }));
}

import * as Plot from "@observablehq/plot";
import type { CategoryChartSpec } from "@/types/api";
import { CHART_COLORS } from "@/features/chat/charts/palette";
import { clamp, estimateTextWidth, formatValue } from "@/features/chat/charts/text";

/**
 * Pure Observable Plot option building for `bar`, `horizontal_bar` and `line`.
 * Kept apart from the React component so sizing, ordering, mirroring and label
 * truncation are unit-testable without a browser.
 *
 * Categories are keyed by INDEX, not by label: two points may share a label, and
 * a band scale keyed on labels would silently merge them. Tick text maps the key
 * back to its (truncated) label; Plot adds a `<title>` with the full label to any
 * tick it truncates.
 */

export const FONT_SIZE = 12;
export const NARROW_PX = 480;
/** Widest a vertical column may be drawn. */
export const MAX_COLUMN = 40;

export interface Datum {
  key: string;
  label: string;
  value: number;
  display: string;
}

export interface CategoryPlot {
  options: Plot.PlotOptions;
  /** Category-label budget in px (the longest label is cut to this). */
  labelBudget: number;
  /** Whether bar/point values are printed beside their marks. */
  valueLabels: boolean;
  data: Datum[];
}

export function toData(spec: CategoryChartSpec): Datum[] {
  return spec.points.map((p, i) => ({ key: String(i), label: p.label, value: p.value, display: formatValue(p.value) }));
}

function tipTitle(spec: CategoryChartSpec) {
  return (d: Datum) => `${d.label}\n${spec.value_label ? `${spec.value_label}: ` : ""}${d.display}`;
}

/** Value domain that always includes the bar baseline at zero. */
function zeroDomain(data: Datum[]): [number, number] {
  const values = data.map((d) => d.value);
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  return lo === hi ? [0, 1] : [lo, hi];
}

const BASE_STYLE = {
  fontFamily: "Geist, system-ui, sans-serif",
  fontSize: `${FONT_SIZE}px`,
  color: CHART_COLORS.axis,
  background: "transparent",
  overflow: "visible",
  // Geometry is computed left to right; mirroring is done with scales and axis
  // anchors, never by CSS direction (which would flip every text-anchor).
  direction: "ltr",
} as const;

function maxLabelWidth(data: Datum[], budget: number): number {
  return Math.min(budget, Math.max(0, ...data.map((d) => estimateTextWidth(d.label, FONT_SIZE))));
}

function horizontalBar(spec: CategoryChartSpec, width: number, rtl: boolean): CategoryPlot {
  const data = toData(spec);
  const narrow = width < NARROW_PX;
  const labelBudget = Math.round(clamp(width * (narrow ? 0.36 : 0.3), 64, 240));
  const startMargin = Math.ceil(maxLabelWidth(data, labelBudget)) + 12;
  const valueLabels = data.length <= 20;
  const valueRoom = valueLabels ? Math.ceil(Math.max(...data.map((d) => estimateTextWidth(d.display, FONT_SIZE)))) + 12 : 16;
  const rowHeight = narrow ? 26 : 28;
  const marginTop = spec.category_label ? 26 : 8;
  const marginBottom = 40;
  const keys = data.map((d) => d.key);
  const label = (k: string) => data[Number(k)]?.label ?? "";
  const anyNegative = data.some((d) => d.value < 0);

  const marks: Plot.Markish[] = [
    Plot.gridX({ stroke: CHART_COLORS.grid, strokeOpacity: 1, ticks: narrow ? 3 : 5 }),
    Plot.axisX({
      label: spec.value_label || null,
      labelArrow: "none",
      labelAnchor: "center",
      ticks: narrow ? 3 : 5,
      tickFormat: (v: number) => formatValue(v),
    }),
    Plot.axisY({
      anchor: rtl ? "right" : "left",
      label: spec.category_label || null,
      labelArrow: "none",
      labelAnchor: "top",
      tickSize: 0,
      tickPadding: 6,
      tickFormat: label,
      textOverflow: "ellipsis",
      lineWidth: labelBudget / FONT_SIZE,
      fill: CHART_COLORS.ink,
    }),
    Plot.barX(data, { x: "value", y: "key", fill: CHART_COLORS.navy, rx: 3, insetTop: 0, insetBottom: 0 }),
    Plot.ruleX([0], { stroke: CHART_COLORS.axis }),
  ];
  if (valueLabels) {
    // Each value sits just past its bar's tip, on the side away from zero.
    marks.push(
      Plot.text(data, {
        x: "value",
        y: "key",
        text: "display",
        textAnchor: "start",
        dx: 6,
        fill: CHART_COLORS.ink,
        fontVariant: "tabular-nums",
        filter: (d: Datum) => d.value >= 0,
        ...(rtl ? { textAnchor: "end", dx: -6 } : {}),
      }),
    );
    if (anyNegative) {
      marks.push(
        Plot.text(data, {
          x: "value",
          y: "key",
          text: "display",
          textAnchor: rtl ? "start" : "end",
          dx: rtl ? 6 : -6,
          fill: CHART_COLORS.ink,
          filter: (d: Datum) => d.value < 0,
        }),
      );
    }
  }
  marks.push(Plot.tip(data, Plot.pointerY({ x: "value", y: "key", title: tipTitle(spec) })));

  return {
    data,
    labelBudget,
    valueLabels,
    options: {
      width,
      height: data.length * rowHeight + marginTop + marginBottom,
      marginTop,
      marginBottom,
      marginLeft: rtl ? valueRoom : startMargin,
      marginRight: rtl ? startMargin : valueRoom,
      style: BASE_STYLE,
      className: "jobit-chart-svg",
      x: { domain: zeroDomain(data), nice: true, reverse: rtl, label: null },
      // Domain order is display order: the first point is the top row.
      y: { domain: keys, padding: 0.25, label: null },
      marks,
    },
  };
}

function columnOrLine(spec: CategoryChartSpec, width: number, rtl: boolean): CategoryPlot {
  const data = toData(spec);
  const narrow = width < NARROW_PX;
  const isLine = spec.type === "line";
  const valueAxis = 52;
  const endMargin = 16;
  const plotWidth = Math.max(40, width - valueAxis - endMargin);
  const slot = plotWidth / data.length;
  const longest = Math.max(...data.map((d) => estimateTextWidth(d.label, FONT_SIZE)));
  // Labels that do not fit their slot are slanted, which buys roughly 2.5x room.
  const rotate = longest > slot - 6;
  const labelBudget = Math.round(rotate ? clamp(width * 0.26, 70, 150) : Math.max(24, slot - 6));
  const rotatedDrop = rotate ? Math.ceil(Math.min(longest, labelBudget) * Math.sin(Math.PI / 4.5)) : 0;
  const marginBottom = 40 + rotatedDrop;
  const marginTop = spec.value_label ? 28 : 14;
  const keys = data.map((d) => d.key);
  const label = (k: string) => data[Number(k)]?.label ?? "";
  const valueLabels = isLine ? true : data.length <= 12 && slot >= 28;
  const baseHeight = narrow ? 240 : 280;
  // Thin marks: a column is at most MAX_COLUMN px wide, the rest of its band is air.
  const bandPadding = data.length > 1 ? 0.3 : 0.6;
  const bandwidth = slot * (1 - bandPadding);
  const barInset = Math.max(0, (bandwidth - MAX_COLUMN) / 2);

  const marks: Plot.Markish[] = [
    Plot.gridY({ stroke: CHART_COLORS.grid, strokeOpacity: 1, ticks: 5 }),
    Plot.axisY({
      anchor: rtl ? "right" : "left",
      label: spec.value_label || null,
      labelArrow: "none",
      labelAnchor: "top",
      ticks: 5,
      tickFormat: (v: number) => formatValue(v),
    }),
    Plot.axisX({
      label: spec.category_label || null,
      labelArrow: "none",
      labelAnchor: "center",
      tickSize: 0,
      tickPadding: 6,
      tickFormat: label,
      textOverflow: "ellipsis",
      lineWidth: labelBudget / FONT_SIZE,
      fill: CHART_COLORS.ink,
      ...(rotate ? { tickRotate: rtl ? 40 : -40 } : {}),
    }),
  ];

  if (isLine) {
    marks.push(
      Plot.lineY(data, { x: "key", y: "value", stroke: CHART_COLORS.navy, strokeWidth: 2, curve: "linear" }),
      Plot.dot(data, { x: "key", y: "value", fill: CHART_COLORS.navy, r: 4, stroke: "#ffffff", strokeWidth: 2 }),
      // A line is labelled at its end only; the tooltip carries every value.
      Plot.text(data.slice(-1), {
        x: "key",
        y: "value",
        text: "display",
        dy: -12,
        fill: CHART_COLORS.ink,
        fontWeight: 600,
      }),
      Plot.tip(data, Plot.pointerX({ x: "key", y: "value", title: tipTitle(spec) })),
    );
  } else {
    marks.push(
      Plot.barY(data, { x: "key", y: "value", fill: CHART_COLORS.navy, rx: 3, insetLeft: barInset, insetRight: barInset }),
      Plot.ruleY([0], { stroke: CHART_COLORS.axis }),
    );
    if (valueLabels) {
      marks.push(
        Plot.text(data, {
          x: "key",
          y: "value",
          text: "display",
          dy: -8,
          fill: CHART_COLORS.ink,
          filter: (d: Datum) => d.value >= 0,
        }),
        Plot.text(data, {
          x: "key",
          y: "value",
          text: "display",
          dy: 10,
          fill: CHART_COLORS.ink,
          filter: (d: Datum) => d.value < 0,
        }),
      );
    }
    marks.push(Plot.tip(data, Plot.pointerX({ x: "key", y: "value", title: tipTitle(spec) })));
  }

  return {
    data,
    labelBudget,
    valueLabels,
    options: {
      width,
      height: baseHeight + rotatedDrop,
      marginTop,
      marginBottom,
      marginLeft: rtl ? endMargin : valueAxis,
      marginRight: rtl ? valueAxis : endMargin,
      style: BASE_STYLE,
      className: "jobit-chart-svg",
      // Categories run in display order from the start side: right to left in RTL.
      x: isLine
        ? { type: "point", domain: keys, reverse: rtl, padding: 0.4, label: null }
        : { type: "band", domain: keys, reverse: rtl, padding: bandPadding, label: null },
      y: isLine
        ? { nice: true, zero: false, label: null }
        : { domain: zeroDomain(data), nice: true, label: null },
      marks,
    },
  };
}

/** Build the Plot options for a category chart drawn `width` px wide. */
export function buildCategoryPlot(spec: CategoryChartSpec, width: number, rtl: boolean): CategoryPlot {
  const w = Math.round(clamp(width, 240, 1200));
  return spec.type === "horizontal_bar" ? horizontalBar(spec, w, rtl) : columnOrLine(spec, w, rtl);
}

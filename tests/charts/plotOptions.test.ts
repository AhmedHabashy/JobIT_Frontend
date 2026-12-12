import { describe, expect, it } from "vitest";
import type { CategoryChartSpec } from "@/types/api";
import { buildCategoryPlot, slantedStartMargin, VALUE_AXIS_MARGIN } from "@/features/chat/charts/plotOptions";
import { estimateTextWidth } from "@/features/chat/charts/text";

const spec = (type: CategoryChartSpec["type"], labels: string[]): CategoryChartSpec => ({
  version: 1,
  type,
  title: "t",
  category_label: "Skill",
  value_label: "Share (%)",
  points: labels.map((label, i) => ({ label, value: 10 + i * 1.25 })),
});

const LONG = "International Financial Reporting Standards (IFRS)";

describe("buildCategoryPlot", () => {
  it("keys categories by index so duplicate labels stay separate bars", () => {
    const b = buildCategoryPlot(spec("horizontal_bar", ["A", "A", "B"]), 600, false);
    expect(b.options.y?.domain).toEqual(["0", "1", "2"]);
    expect(b.data.map((d) => d.label)).toEqual(["A", "A", "B"]);
  });

  it("formats values with at most one decimal", () => {
    const b = buildCategoryPlot(spec("bar", ["a", "b", "c"]), 600, false);
    expect(b.data.map((d) => d.display)).toEqual(["10", "11.3", "12.5"]);
  });

  it("sizes the start margin from the labels, capped by the width budget", () => {
    const short = buildCategoryPlot(spec("horizontal_bar", ["Excel"]), 1000, false);
    const long = buildCategoryPlot(spec("horizontal_bar", ["Excel", LONG]), 1000, false);
    const narrow = buildCategoryPlot(spec("horizontal_bar", ["Excel", LONG]), 320, false);
    expect(long.options.marginLeft!).toBeGreaterThan(short.options.marginLeft!);
    expect(narrow.options.marginLeft!).toBeLessThanOrEqual(narrow.labelBudget + 12);
    expect(narrow.labelBudget).toBeLessThan(long.labelBudget);
    // The plot area is never eaten by labels.
    expect(narrow.options.marginLeft! + narrow.options.marginRight!).toBeLessThan(320 * 0.6);
  });

  it("mirrors horizontal bars for rtl: values reversed, labels' margin on the right", () => {
    const ltr = buildCategoryPlot(spec("horizontal_bar", ["Excel", LONG]), 600, false);
    const rtl = buildCategoryPlot(spec("horizontal_bar", ["Excel", LONG]), 600, true);
    expect(ltr.options.x?.reverse).toBe(false);
    expect(rtl.options.x?.reverse).toBe(true);
    expect(rtl.options.marginRight).toBe(ltr.options.marginLeft);
    expect(rtl.options.marginLeft).toBe(ltr.options.marginRight);
  });

  it("mirrors vertical bars and lines for rtl", () => {
    for (const type of ["bar", "line"] as const) {
      const rtl = buildCategoryPlot(spec(type, ["a", "b"]), 600, true);
      expect(rtl.options.x?.reverse).toBe(true);
      expect(rtl.options.marginRight!).toBeGreaterThan(rtl.options.marginLeft!);
    }
  });

  it("grows a horizontal bar chart's height with its rows", () => {
    const few = buildCategoryPlot(spec("horizontal_bar", ["a", "b"]), 600, false);
    const many = buildCategoryPlot(spec("horizontal_bar", Array.from({ length: 50 }, (_, i) => `s${i}`)), 600, false);
    expect(many.options.height!).toBeGreaterThan(few.options.height! * 10);
  });

  it("slants vertical-bar labels that do not fit their slot and leaves room for them", () => {
    const fits = buildCategoryPlot(spec("bar", ["a", "b"]), 1000, false);
    const slanted = buildCategoryPlot(spec("bar", Array.from({ length: 12 }, () => LONG)), 360, false);
    expect(slanted.options.marginBottom!).toBeGreaterThan(fits.options.marginBottom!);
    expect(slanted.options.height!).toBeGreaterThan(fits.options.height! - 40);
  });

  it("always includes zero in a bar chart's value domain", () => {
    const b = buildCategoryPlot(spec("bar", ["a"]), 600, false);
    expect((b.options.y?.domain as number[])[0]).toBe(0);
    const neg = buildCategoryPlot({ ...spec("horizontal_bar", ["a"]), points: [{ label: "a", value: -5 }] }, 600, false);
    expect(neg.options.x?.domain).toEqual([-5, 0]);
  });

  it("widens the start margin so a slanted first label is not clipped (LTR left, RTL right)", () => {
    const labels = Array.from({ length: 10 }, () => "Communication skills");
    const ltr = buildCategoryPlot(spec("bar", labels), 600, false);
    const rtl = buildCategoryPlot(spec("bar", labels), 600, true);
    const reach = Math.min(estimateTextWidth("Communication skills", 12), ltr.labelBudget) * Math.cos((40 * Math.PI) / 180);
    expect(ltr.options.marginLeft!).toBeGreaterThan(VALUE_AXIS_MARGIN);
    // The first tick sits less than one slot in, so the margin holds most of the reach.
    const step = (600 - ltr.options.marginLeft! - ltr.options.marginRight!) / (labels.length + 0.3);
    expect(ltr.options.marginLeft! + step * 0.65 - reach - 6).toBeGreaterThanOrEqual(-0.5);
    expect(rtl.options.marginRight).toBe(ltr.options.marginLeft);
    expect(rtl.options.marginLeft).toBe(ltr.options.marginRight);
  });

  it("keeps the value-axis margin when labels are upright or short", () => {
    expect(buildCategoryPlot(spec("bar", ["a", "b"]), 600, false).options.marginLeft).toBe(VALUE_AXIS_MARGIN);
    expect(slantedStartMargin([10, 10, 10], 600, 16, false, 0.3)).toBe(VALUE_AXIS_MARGIN);
  });

  it("caps the slanted margin at half the chart", () => {
    expect(slantedStartMargin([5000], 300, 16, false, 0.6)).toBe(150);
  });
});

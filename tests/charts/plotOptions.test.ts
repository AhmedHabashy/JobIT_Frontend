import { describe, expect, it } from "vitest";
import type { CategoryChartSpec } from "@/types/api";
import { buildCategoryPlot } from "@/features/chat/charts/plotOptions";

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
});

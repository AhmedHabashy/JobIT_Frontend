import { describe, expect, it } from "vitest";
import type { PathwayChartSpec, SkillMapChartSpec } from "@/types/api";
import { layoutPathway, PATHWAY_NARROW_PX } from "@/features/chat/charts/graph/layoutPathway";
import { layoutSkillMap } from "@/features/chat/charts/graph/layoutSkillMap";
import { rectInside, rectsOverlap, type GraphLayout, type Rect } from "@/features/chat/charts/graph/model";
import { estimateTextWidth, formatValue, truncateToWidth, wrapText } from "@/features/chat/charts/text";
import { layoutSlices } from "@/features/chat/charts/sliceLayout";

const LONG = "International Financial Reporting Standards and regulatory compliance specialist";
const WIDTHS = [320, 480, 1000];

function pathway(destinations: number, long: boolean): PathwayChartSpec {
  const name = (s: string) => (long ? `${s} ${LONG}` : s);
  const perDest = [4, 3, 2][destinations - 1]!;
  return {
    version: 1,
    type: "pathway",
    title: "t",
    current: name("Accounting intern"),
    carried_skills: ["Communication", name("Excel"), "Teamwork", "Reporting"],
    destinations: Array.from({ length: destinations }, (_, i) => ({
      name: name(`Destination ${i + 1}`),
      relation: long ? `less exposed: Gradient ${i + 1}, ${LONG}` : `rel ${i + 1}`,
      skills_to_learn: Array.from({ length: perDest }, (__, j) => name(`Skill ${i}.${j}`)),
    })),
    legend: { carried: "c", learn: "l" },
  };
}

function skillMap(have: number, missing: number, long: boolean): SkillMapChartSpec {
  const name = (s: string) => (long ? `${s} ${LONG}` : s);
  return {
    version: 1,
    type: "skill_map",
    title: "t",
    center: name("Data analyst"),
    have: Array.from({ length: have }, (_, i) => name(`Have ${i}`)),
    missing: Array.from({ length: missing }, (_, i) => name(`Missing ${i}`)),
    legend: { have: "h", missing: "m" },
  };
}

/** Every drawn box: nodes and edge captions. */
function boxes(layout: GraphLayout): (Rect & { id: string })[] {
  return [
    ...layout.nodes,
    ...layout.edges.flatMap((e) => (e.label ? [{ ...e.label, id: `label:${e.id}` }] : [])),
  ];
}

function expectClean(layout: GraphLayout) {
  const all = boxes(layout);
  for (const b of all) {
    expect(rectInside(b, layout.width, layout.height), `${b.id} inside the viewBox`).toBe(true);
    expect(b.width).toBeGreaterThan(0);
    expect(b.height).toBeGreaterThan(0);
  }
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      expect(rectsOverlap(all[i]!, all[j]!), `${all[i]!.id} overlaps ${all[j]!.id}`).toBe(false);
    }
  }
  for (const e of layout.edges) {
    for (const p of e.points) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(layout.width);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(layout.height);
    }
  }
}

const center = (r: Rect) => r.x + r.width / 2;
const node = (l: GraphLayout, id: string) => l.nodes.find((n) => n.id === id)!;

describe("layoutPathway", () => {
  for (const n of [1, 2, 3]) {
    for (const long of [false, true]) {
      for (const width of WIDTHS) {
        for (const rtl of [false, true]) {
          it(`${n} destination(s), ${long ? "long" : "short"} labels, ${width}px, ${rtl ? "rtl" : "ltr"}: no overlap, all inside`, () => {
            const spec = pathway(n, long);
            const layout = layoutPathway(spec, width, rtl);
            expectClean(layout);
            expect(layout.width).toBeLessThanOrEqual(Math.max(width, 260));
            // One node per role and skill, one arrow per destination.
            const skills = spec.destinations.reduce((s, d) => s + d.skills_to_learn.length, 0);
            expect(layout.nodes).toHaveLength(1 + n + spec.carried_skills.length + skills);
            const moves = layout.edges.filter((e) => e.kind === "move");
            expect(moves).toHaveLength(n);
            expect(moves.every((e) => e.arrow && e.from === "current")).toBe(true);
          });
        }
      }
    }
  }

  it("attaches carried skills to the current role and skills to learn to their destination", () => {
    const layout = layoutPathway(pathway(3, false), 1000, false);
    const carried = layout.edges.filter((e) => e.kind === "carried");
    expect(carried).toHaveLength(4);
    expect(carried.every((e) => e.from === "current")).toBe(true);
    for (const e of layout.edges.filter((e) => e.kind === "learn")) {
      expect(e.to.startsWith(`learn-${e.from.split("-")[1]}-`)).toBe(true);
    }
  });

  it("puts the relation caption on its arrow, and omits it when empty", () => {
    const spec = pathway(2, false);
    spec.destinations[1]!.relation = "";
    const layout = layoutPathway(spec, 1000, false);
    const moves = layout.edges.filter((e) => e.kind === "move");
    expect(moves[0]!.label?.label.text).toBe("rel 1");
    expect(moves[1]!.label).toBeUndefined();
    // The caption sits just above the arrow's last leg, between trunk and box.
    const last = moves[0]!.points.at(-1)!;
    const lab = moves[0]!.label!;
    expect(lab.y + lab.height).toBeLessThanOrEqual(last.y);
    expect(lab.x + lab.width).toBeLessThanOrEqual(last.x);
  });

  it("wide: current role on the start side, destinations on the far side; mirrored when rtl", () => {
    const spec = pathway(3, false);
    const ltr = layoutPathway(spec, 1000, false);
    const rtl = layoutPathway(spec, 1000, true);
    expect(center(node(ltr, "current"))).toBeLessThan(center(node(ltr, "dest-0")));
    expect(center(node(rtl, "current"))).toBeGreaterThan(center(node(rtl, "dest-0")));
    // Exact mirror: every node's x reflects across the layout's width.
    for (const n of ltr.nodes) {
      const m = node(rtl, n.id);
      expect(m.x).toBeCloseTo(ltr.width - n.x - n.width);
      expect(m.y).toBe(n.y);
    }
    // Arrows still end at the destination box edge.
    const move = rtl.edges.find((e) => e.kind === "move" && e.to === "dest-0")!;
    const d = node(rtl, "dest-0");
    expect(move.points.at(-1)!.x).toBeCloseTo(d.x + d.width);
  });

  it("narrow: stacks vertically, destinations below the current role, indented on the start side", () => {
    const spec = pathway(3, true);
    const ltr = layoutPathway(spec, 320, false);
    const rtl = layoutPathway(spec, 320, true);
    expect(ltr.width).toBeLessThan(PATHWAY_NARROW_PX);
    const cur = node(ltr, "current");
    for (const id of ["dest-0", "dest-1", "dest-2"]) {
      expect(node(ltr, id).y).toBeGreaterThan(cur.y + cur.height);
      expect(node(ltr, id).x).toBeGreaterThan(cur.x);
      // RTL: the indent is on the right.
      expect(node(rtl, id).x + node(rtl, id).width).toBeLessThan(node(rtl, "current").x + node(rtl, "current").width);
    }
    expect(node(ltr, "dest-0").y).toBeLessThan(node(ltr, "dest-1").y);
    expect(node(ltr, "dest-1").y).toBeLessThan(node(ltr, "dest-2").y);
  });

  it("grows its height with content instead of squashing three destinations", () => {
    const one = layoutPathway(pathway(1, false), 1000, false);
    const three = layoutPathway(pathway(3, true), 1000, false);
    expect(three.height).toBeGreaterThan(one.height);
    expect(three.height).toBeGreaterThan(320);
  });

  it("wraps long text, ellipsises past the line cap and keeps the full text", () => {
    const layout = layoutPathway(pathway(1, true), 320, false);
    const cur = node(layout, "current");
    expect(cur.label.text).toBe(`Accounting intern ${LONG}`);
    expect(cur.label.lines.length).toBeLessThanOrEqual(3);
    for (const n of layout.nodes) {
      for (const line of n.label.lines) {
        expect(estimateTextWidth(line, n.label.fontSize)).toBeLessThanOrEqual(n.width);
      }
      if (n.label.truncated) expect(n.label.lines.at(-1)!.endsWith("…")).toBe(true);
    }
  });
});

describe("layoutSkillMap", () => {
  const shapes: [number, number][] = [
    [5, 5],
    [0, 1],
    [1, 0],
    [5, 2],
    [2, 5],
  ];
  for (const [have, missing] of shapes) {
    for (const long of [false, true]) {
      for (const width of WIDTHS) {
        for (const rtl of [false, true]) {
          it(`${have} have / ${missing} missing, ${long ? "long" : "short"}, ${width}px, ${rtl ? "rtl" : "ltr"}`, () => {
            const layout = layoutSkillMap(skillMap(have, missing, long), width, rtl);
            expectClean(layout);
            expect(layout.nodes).toHaveLength(1 + have + missing);
            expect(layout.edges).toHaveLength(have + missing);
            expect(layout.edges.every((e) => e.to === "center" && !e.arrow)).toBe(true);
          });
        }
      }
    }
  }

  it("puts have on the start side and missing on the far side, mirrored when rtl", () => {
    const spec = skillMap(3, 3, false);
    for (const width of WIDTHS) {
      const ltr = layoutSkillMap(spec, width, false);
      const rtl = layoutSkillMap(spec, width, true);
      const c = center(node(ltr, "center"));
      expect(center(node(ltr, "have-0"))).toBeLessThan(c);
      expect(center(node(ltr, "missing-0"))).toBeGreaterThan(c);
      const rc = center(node(rtl, "center"));
      expect(center(node(rtl, "have-0"))).toBeGreaterThan(rc);
      expect(center(node(rtl, "missing-0"))).toBeLessThan(rc);
    }
  });
});

describe("text helpers", () => {
  it("formats with at most one decimal and never rescales", () => {
    expect(formatValue(41.2)).toBe("41.2");
    expect(formatValue(9.75)).toBe("9.8");
    expect(formatValue(18)).toBe("18");
    expect(formatValue(0.04)).toBe("0");
    expect(formatValue(-0.04)).toBe("0");
    expect(formatValue(12345.67)).toBe("12,345.7");
  });

  it("truncates with an ellipsis only when needed", () => {
    expect(truncateToWidth("Excel", 200, 12)).toEqual({ text: "Excel", truncated: false });
    const t = truncateToWidth(LONG, 80, 12);
    expect(t.truncated).toBe(true);
    expect(t.text.endsWith("…")).toBe(true);
    expect(estimateTextWidth(t.text, 12)).toBeLessThanOrEqual(80);
  });

  it("wraps on words and caps the line count", () => {
    const w = wrapText(LONG, 120, 12, 2);
    expect(w.lines).toHaveLength(2);
    expect(w.truncated).toBe(true);
    expect(wrapText("a b", 500, 12, 3)).toEqual({ lines: ["a b"], truncated: false });
    expect(wrapText("", 100, 12, 2)).toEqual({ lines: [], truncated: false });
  });

  it("breaks an over-long word by character and keeps each line within the width", () => {
    const w = wrapText(`Hi ${"x".repeat(60)} end`, 100, 12, 10);
    expect(w.truncated).toBe(false);
    expect(w.lines[0]).toBe("Hi");
    expect(w.lines.join("").replace(/ /g, "")).toBe(`Hi${"x".repeat(60)}end`);
    for (const l of w.lines) expect(estimateTextWidth(l, 12)).toBeLessThanOrEqual(100);
  });

  it.each([
    ["one 100k-character word", "x".repeat(100_000)],
    ["100k characters of short words", "ab ".repeat(33_334)],
    ["100k characters of Arabic", "مهارة".repeat(20_000)],
  ])("wraps %s in a few milliseconds (linear, stops after maxLines + 1)", (_name, text) => {
    const t0 = performance.now();
    const w = wrapText(text, 120, 12, 3);
    const ms = performance.now() - t0;
    expect(w.lines).toHaveLength(3);
    expect(w.truncated).toBe(true);
    expect(w.lines[2]!.endsWith("…")).toBe(true);
    for (const l of w.lines) expect(estimateTextWidth(l, 12)).toBeLessThanOrEqual(120);
    // The old implementation took ~6 s on 50k characters.
    expect(ms).toBeLessThan(25);
  });

  it("stays fast when every line is allowed (time grows linearly with length)", () => {
    const time = (n: number) => {
      const t0 = performance.now();
      wrapText("x".repeat(n), 120, 12, Number.MAX_SAFE_INTEGER);
      return performance.now() - t0;
    };
    time(10_000); // warm up
    expect(time(100_000)).toBeLessThan(200);
  });
});

describe("layoutSlices", () => {
  const spec = {
    version: 1 as const,
    type: "donut" as const,
    title: "",
    slices: [
      { label: "a", value: 55 },
      { label: "b", value: 30 },
      { label: "c", value: 15 },
      { label: "zero", value: 0 },
    ],
  };

  it("computes shares of the total and keeps display order", () => {
    const s = layoutSlices(spec, 200, false);
    expect(s.map((x) => x.label)).toEqual(["a", "b", "c", "zero"]);
    expect(s.map((x) => Math.round(x.share))).toEqual([55, 30, 15, 0]);
  });

  it("runs clockwise from twelve o'clock, counter-clockwise when rtl", () => {
    // The first slice's centroid is right of centre in LTR and left of it in RTL.
    expect(layoutSlices(spec, 200, false)[0]!.centroid[0]).toBeGreaterThan(0);
    expect(layoutSlices(spec, 200, true)[0]!.centroid[0]).toBeLessThan(0);
  });

  it("uses fixed categorical colours, grey past the palette", () => {
    const many = { ...spec, slices: Array.from({ length: 10 }, (_, i) => ({ label: `${i}`, value: 1 })) };
    const s = layoutSlices(many, 200, false);
    expect(s[0]!.color).toBe("#123a5a");
    expect(s[1]!.color).toBe("#c6892b");
    expect(s[2]!.color).toBe("#2e7d5b");
    expect(s[9]!.color).toBe("#b8c1cf");
  });
});

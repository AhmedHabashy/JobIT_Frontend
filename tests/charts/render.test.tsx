import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import type { Chart, ChartSpec } from "@/types/api";
import { ChartRenderer } from "@/features/chat/charts/ChartRenderer";
import { UNAVAILABLE_TEXT } from "@/features/chat/charts/unavailableText";
import PlotChart from "@/features/chat/charts/PlotChart";
import { buildCategoryPlot, MAX_COLUMN } from "@/features/chat/charts/plotOptions";
import { estimateTextWidth } from "@/features/chat/charts/text";
import D3Chart from "@/features/chat/charts/D3Chart";
import { EXTRA_CASES, FIXTURE_CASES } from "@/dev/galleryCases";

type Payload = { rtl: boolean; spec: ChartSpec };

const valid = FIXTURE_CASES.filter((c) => c.valid).map((c) => [c.name, c.payload as Payload] as const);
const invalid = FIXTURE_CASES.filter((c) => !c.valid).map((c) => [c.name, c.payload] as const);

/** Every string a spec asks to be shown. */
function labelsOf(spec: ChartSpec): string[] {
  switch (spec.type) {
    case "bar":
    case "horizontal_bar":
    case "line":
      return [spec.category_label, spec.value_label, ...spec.points.map((p) => p.label)].filter(Boolean);
    case "pie":
    case "donut":
      return spec.slices.map((s) => s.label);
    case "table":
      return [...spec.columns, ...spec.rows.flat().filter((c): c is string => typeof c === "string")];
    case "pathway":
      return [
        spec.current,
        ...spec.carried_skills,
        ...spec.destinations.flatMap((d) => [d.name, d.relation, ...d.skills_to_learn]),
        spec.legend.carried,
        spec.legend.learn,
      ].filter(Boolean);
    case "skill_map":
      return [spec.center, ...spec.have, ...spec.missing, spec.legend.have, spec.legend.missing];
    case "unavailable":
      return [];
  }
}

/** The number of data marks a spec should produce, and how to count them. */
function marks(spec: ChartSpec): [selector: string, count: number][] {
  switch (spec.type) {
    case "bar":
    case "horizontal_bar":
      return [['g[aria-label="bar"] rect', spec.points.length]];
    case "line":
      return [
        ['g[aria-label="dot"] circle', spec.points.length],
        ['g[aria-label="line"] path', 1],
      ];
    case "pie":
    case "donut":
      return [
        ["path[data-slice]", spec.slices.length],
        ["li[data-legend]", spec.slices.length],
      ];
    case "table":
      return [
        ["tbody tr", spec.rows.length],
        ["thead th", spec.columns.length],
      ];
    case "pathway": {
      const skills = spec.destinations.reduce((n, d) => n + d.skills_to_learn.length, 0);
      return [
        ["[data-node]", 1 + spec.destinations.length + spec.carried_skills.length + skills],
        ['[data-edge][data-kind="move"]', spec.destinations.length],
        ["[data-edge]", spec.destinations.length + spec.carried_skills.length + skills],
      ];
    }
    case "skill_map":
      return [
        ["[data-node]", 1 + spec.have.length + spec.missing.length],
        ["[data-edge]", spec.have.length + spec.missing.length],
      ];
    case "unavailable":
      return [];
  }
}

/** Render a payload through the single entry point and wait for its lazy chunk. */
async function renderChart(payload: unknown) {
  const view = render(<ChartRenderer chart={payload as Chart} />);
  await waitFor(() => {
    const done =
      view.container.querySelector("svg, table") || view.container.querySelector('[data-chart-type="unavailable"]');
    expect(done).not.toBeNull();
  });
  return view;
}

describe("ChartRenderer renders every valid fixture", () => {
  it.each(valid)("%s", async (_name, payload) => {
    const { container } = await renderChart(payload);
    const spec = payload.spec;
    const text = container.textContent ?? "";

    if (spec.type === "unavailable") {
      expect(text).toContain(spec.title);
      expect(text).toContain(payload.rtl ? UNAVAILABLE_TEXT.ar : UNAVAILABLE_TEXT.en);
      return;
    }

    const figure = container.querySelector("figure")!;
    expect(figure.getAttribute("dir")).toBe(payload.rtl ? "rtl" : "ltr");
    expect(figure.getAttribute("data-chart-type")).toBe(spec.type);
    expect(container.querySelector("figcaption")?.textContent).toBe(spec.title);

    // Full text of every label is in the DOM, as visible text or in a <title>.
    for (const label of labelsOf(spec)) expect(text).toContain(label);

    for (const [selector, count] of marks(spec)) {
      expect(container.querySelectorAll(selector), selector).toHaveLength(count);
    }
  });
});

describe("unavailable note", () => {
  it.each(invalid)("invalid fixture %s shows the English note", async (_name, payload) => {
    const { container } = await renderChart(payload);
    const note = container.querySelector('[role="note"]')!;
    expect(note).not.toBeNull();
    expect(note.textContent).toContain(UNAVAILABLE_TEXT.en);
    expect(note.getAttribute("dir")).toBe("ltr");
    expect(container.querySelector("figure, svg, table")).toBeNull();
  });

  it("shows the Arabic note for an invalid rtl payload", async () => {
    const { container } = await renderChart({ chart_type: "bar", rtl: true, spec: { version: 2 } });
    const note = container.querySelector('[role="note"]')!;
    expect(note.getAttribute("dir")).toBe("rtl");
    expect(note.textContent).toContain(UNAVAILABLE_TEXT.ar);
    expect(note.textContent).not.toContain(UNAVAILABLE_TEXT.en);
  });

  it("never falls back to Plotly: a payload with only plotly_json shows the note", async () => {
    for (const rtl of [false, true]) {
      const plotly = JSON.stringify({ data: [{ type: "bar", x: ["a"], y: [1] }], layout: { title: "Old" } });
      const { container, unmount } = await renderChart({ rtl, plotly_json: plotly });
      expect(container.textContent).toContain(rtl ? UNAVAILABLE_TEXT.ar : UNAVAILABLE_TEXT.en);
      expect(container.textContent).not.toContain("Old");
      unmount();
    }
  });

  it("the unavailable spec shows its title in the chart's language", async () => {
    const { container } = await renderChart({
      rtl: true,
      spec: { version: 1, type: "unavailable", title: "رسم قديم", reason: "legacy_unconvertible" },
    });
    expect(container.textContent).toContain("رسم قديم");
    expect(container.textContent).toContain(UNAVAILABLE_TEXT.ar);
  });
});

describe("widths and RTL", () => {
  const hbar = FIXTURE_CASES.find((c) => c.name === "horizontal_bar_en_long_labels.json")!.payload as Payload;
  const arHbar = EXTRA_CASES.find((c) => c.name.startsWith("extra: horizontal_bar"))!.payload as Payload;

  function tickX(container: HTMLElement): number[] {
    return [...container.querySelectorAll('g[aria-label="y-axis tick label"] text')].map((t) =>
      Number(/translate\(([-\d.]+)/.exec(t.getAttribute("transform") ?? "")?.[1]),
    );
  }

  it.each([320, 480, 1000])("horizontal bar at %ipx keeps the first point on top and the full label", (width) => {
    const { container } = render(<PlotChart spec={hbar.spec as never} width={width} rtl={false} />);
    const svg = container.querySelector("svg")!;
    expect(Number(svg.getAttribute("width"))).toBe(width);
    const rects = [...container.querySelectorAll('g[aria-label="bar"] rect')];
    const ys = rects.map((r) => Number(r.getAttribute("y")));
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    expect(container.textContent).toContain("International Financial Reporting Standards (IFRS)");
  });

  it("truncates a long category label visibly and keeps the full text in a <title>", () => {
    const { container } = render(<PlotChart spec={hbar.spec as never} width={320} rtl={false} />);
    const ticks = [...container.querySelectorAll('g[aria-label="y-axis tick label"] text')];
    const long = ticks.find((t) => t.querySelector("title"));
    expect(long).toBeDefined();
    expect(long!.querySelector("title")!.textContent).toBe("International Financial Reporting Standards (IFRS)");
    expect(long!.firstChild?.textContent?.endsWith("…")).toBe(true);
  });

  it("LTR horizontal bars put the labels left of the bars; RTL mirrors them to the right", () => {
    const ltr = render(<PlotChart spec={arHbar.spec as never} width={600} rtl={false} />).container;
    const bars = (c: HTMLElement) => [...c.querySelectorAll('g[aria-label="bar"] rect')];
    const minBarX = Math.min(...bars(ltr).map((r) => Number(r.getAttribute("x"))));
    expect(Math.max(...tickX(ltr))).toBeLessThanOrEqual(minBarX);

    const rtl = render(<PlotChart spec={arHbar.spec as never} width={600} rtl />).container;
    const maxBarEnd = Math.max(...bars(rtl).map((r) => Number(r.getAttribute("x")) + Number(r.getAttribute("width"))));
    expect(Math.min(...tickX(rtl))).toBeGreaterThanOrEqual(maxBarEnd);
    // Bars grow from the right: the longest (first) bar starts furthest left.
    const xs = bars(rtl).map((r) => Number(r.getAttribute("x")));
    expect(xs[0]).toBe(Math.min(...xs));
  });

  it.each([360, 1000])("columns are thin marks (at most MAX_COLUMN px) at %ipx", (width) => {
    const bar = FIXTURE_CASES.find((c) => c.name === "bar_en.json")!.payload as Payload;
    const { container } = render(<PlotChart spec={bar.spec as never} width={width} rtl={false} />);
    const widths = [...container.querySelectorAll('g[aria-label="bar"] rect')].map((r) => Number(r.getAttribute("width")));
    expect(widths).toHaveLength(3);
    for (const w of widths) expect(w).toBeLessThanOrEqual(MAX_COLUMN + 0.5);
  });

  it.each([
    [360, false],
    [600, false],
    [1000, false],
    [360, true],
    [600, true],
    [1000, true],
  ])("slanted category labels stay inside the svg at %ipx (rtl %s)", (width, rtl) => {
    const name = rtl ? "extra: bar, 12 long categories (slanted labels), Arabic" : "extra: bar, 12 long categories (slanted labels)";
    const c = EXTRA_CASES.find((x) => x.name === name)!.payload as Payload;
    const { container } = render(<PlotChart spec={c.spec as never} width={width} rtl={rtl} />);
    const g = container.querySelector('g[aria-label="x-axis tick label"]')!;
    const offset = Number(/translate\(([-\d.]+)/.exec(g.getAttribute("transform") ?? "")?.[1] ?? 0);
    const rotate = /rotate\(([-\d.]+)\)/.exec(g.querySelector("text")!.getAttribute("transform") ?? "")?.[1];
    expect(Math.abs(Number(rotate))).toBe(40);
    const budget = buildCategoryPlot(c.spec as never, width, rtl).labelBudget;
    for (const t of g.querySelectorAll("text")) {
      const x = offset + Number(/translate\(([-\d.]+)/.exec(t.getAttribute("transform") ?? "")?.[1]);
      const shown = t.firstChild?.textContent ?? "";
      const reach = Math.min(estimateTextWidth(shown, 12), budget) * Math.cos((40 * Math.PI) / 180);
      if (rtl) expect(x + reach).toBeLessThanOrEqual(width + 0.5);
      else expect(x - reach).toBeGreaterThanOrEqual(-0.5);
    }
  });

  it("RTL vertical bars run right to left", () => {
    const bar = FIXTURE_CASES.find((c) => c.name === "bar_en.json")!.payload as Payload;
    const xs = (rtl: boolean) =>
      [...render(<PlotChart spec={bar.spec as never} width={600} rtl={rtl} />).container.querySelectorAll(
        'g[aria-label="bar"] rect',
      )].map((r) => Number(r.getAttribute("x")));
    const l = xs(false);
    const r = xs(true);
    expect(l[0]).toBeLessThan(l[2]!);
    expect(r[0]).toBeGreaterThan(r[2]!);
  });

  it.each([320, 600, 1000])("graphs render at %ipx with every node", (width) => {
    for (const c of [...FIXTURE_CASES, ...EXTRA_CASES].filter((x) => x.valid)) {
      const p = c.payload as Payload;
      if (p.spec.type !== "pathway" && p.spec.type !== "skill_map") continue;
      const { container, unmount } = render(<D3Chart spec={p.spec} width={width} rtl={p.rtl} />);
      const svg = container.querySelector("svg")!;
      const [, , vw] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      expect(vw).toBeLessThanOrEqual(Math.max(width, 260));
      for (const label of labelsOf(p.spec)) expect(container.textContent).toContain(label);
      unmount();
    }
  });

  it("pie values are formatted with at most one decimal", () => {
    const spec = {
      version: 1 as const,
      type: "pie" as const,
      title: "",
      slices: [
        { label: "a", value: 1 },
        { label: "b", value: 2 },
      ],
    };
    const { container } = render(<D3Chart spec={spec} width={600} rtl={false} />);
    expect(container.textContent).toContain("33.3%");
    expect(container.textContent).toContain("66.7%");
  });

  it("table: null cells are empty, numbers aligned to the end edge", async () => {
    const table = FIXTURE_CASES.find((c) => c.name === "table_en.json")!.payload;
    const { container } = await renderChart(table);
    const cells = [...container.querySelectorAll("tbody tr")].map((tr) => [...tr.querySelectorAll("td")]);
    expect(cells[2]![1]!.textContent).toBe("");
    expect(cells[0]![1]!.textContent).toBe("40");
    expect(cells[0]![1]!.className).toContain("text-end");
    expect(cells[0]![0]!.className).toContain("text-start");
    expect(container.querySelector(".overflow-x-auto table")).not.toBeNull();
  });
});

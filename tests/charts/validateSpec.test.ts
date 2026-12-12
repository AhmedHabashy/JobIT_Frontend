import { describe, expect, it } from "vitest";
import { payloadRtl, validateSpec } from "@/features/chat/charts/validateSpec";
import { FIXTURE_CASES } from "@/dev/galleryCases";

const valid = FIXTURE_CASES.filter((c) => c.valid);
const invalid = FIXTURE_CASES.filter((c) => !c.valid);

const bar = () => ({
  chart_type: "bar",
  rtl: false,
  spec: {
    version: 1,
    type: "bar",
    title: "t",
    category_label: "c",
    value_label: "v",
    points: [{ label: "a", value: 1 }],
  },
});

const pathway = () => ({
  chart_type: "pathway",
  rtl: false,
  spec: {
    version: 1,
    type: "pathway",
    title: "t",
    current: "A",
    carried_skills: ["x"],
    destinations: [{ name: "B", relation: "", skills_to_learn: ["y"] }],
    legend: { carried: "c", learn: "l" },
  },
});

describe("contract fixtures", () => {
  it("finds every fixture file", () => {
    expect(valid.length).toBe(13);
    expect(invalid.length).toBe(20);
    expect(valid.map((c) => c.name)).toContain("normalised_and_clipped_strings.json");
    expect(invalid.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        "invalid/label_too_long.json",
        "invalid/title_too_long.json",
        "invalid/label_with_newline.json",
      ]),
    );
  });

  it.each(valid.map((c) => [c.name, c.payload] as const))("accepts %s", (_name, payload) => {
    const spec = validateSpec(payload);
    expect(spec).not.toBeNull();
    // The result is exactly the contract's spec: no field added, none dropped.
    expect(spec).toEqual((payload as { spec: unknown }).spec);
  });

  it.each(invalid.map((c) => [c.name, c.payload] as const))("rejects %s", (_name, payload) => {
    expect(validateSpec(payload)).toBeNull();
  });
});

describe("validateSpec edge cases", () => {
  it("accepts the baseline payloads used below", () => {
    expect(validateSpec(bar())).not.toBeNull();
    expect(validateSpec(pathway())).not.toBeNull();
  });

  it.each([NaN, Infinity, -Infinity])("rejects a non-finite value %s", (v) => {
    const p = bar();
    p.spec.points[0]!.value = v;
    expect(validateSpec(p)).toBeNull();
  });

  it("rejects non-finite slice values and table cells", () => {
    const pie = { rtl: false, spec: { version: 1, type: "pie", title: "", slices: [{ label: "a", value: Infinity }] } };
    expect(validateSpec(pie)).toBeNull();
    const table = { rtl: false, spec: { version: 1, type: "table", title: "", columns: ["a"], rows: [[NaN]] } };
    expect(validateSpec(table)).toBeNull();
  });

  it("rejects a chart_type that differs from spec.type, and accepts it absent", () => {
    expect(validateSpec({ ...bar(), chart_type: "line" })).toBeNull();
    const { chart_type: _omit, ...noType } = bar();
    expect(validateSpec(noType)).not.toBeNull();
  });

  it("checks the title length in characters (200 ok, 201 rejected)", () => {
    const p = bar();
    p.spec.title = "x".repeat(200);
    expect(validateSpec(p)).not.toBeNull();
    p.spec.title = "x".repeat(201);
    expect(validateSpec(p)).toBeNull();
    // Counted in code points like the backend, not UTF-16 units.
    p.spec.title = "😀".repeat(200);
    expect(validateSpec(p)).not.toBeNull();
  });

  it("allows an empty title and empty axis labels", () => {
    const p = bar();
    p.spec.title = "";
    p.spec.category_label = "";
    p.spec.value_label = "";
    expect(validateSpec(p)).not.toBeNull();
  });

  it("rejects a missing or malformed legend", () => {
    const { legend: _l, ...noLegend } = pathway().spec;
    expect(validateSpec({ ...pathway(), spec: noLegend })).toBeNull();
    const p = pathway();
    (p.spec.legend as unknown) = { carried: "c" };
    expect(validateSpec(p)).toBeNull();
    (p.spec.legend as unknown) = ["c", "l"];
    expect(validateSpec(p)).toBeNull();
  });

  it("requires non-empty current / destination name / center", () => {
    const p = pathway();
    p.spec.current = "   ";
    expect(validateSpec(p)).toBeNull();
    const q = pathway();
    q.spec.destinations[0]!.name = "";
    expect(validateSpec(q)).toBeNull();
  });

  it("enforces the list caps", () => {
    const p = pathway();
    p.spec.carried_skills = ["a", "b", "c", "d", "e"];
    expect(validateSpec(p)).toBeNull();
    const q = pathway();
    q.spec.destinations[0]!.skills_to_learn = ["a", "b", "c", "d", "e"];
    expect(validateSpec(q)).toBeNull();
    const r = pathway();
    r.spec.destinations[0]!.skills_to_learn = ["a", "b", "c", "d"];
    expect(validateSpec(r)).not.toBeNull();
  });

  it("rejects 9 columns, 21 slices and 6 skills on a skill-map side", () => {
    const table = { rtl: false, spec: { version: 1, type: "table", title: "", columns: Array(9).fill("c"), rows: [] } };
    expect(validateSpec(table)).toBeNull();
    const ok = { rtl: false, spec: { ...table.spec, columns: Array(8).fill("c") } };
    expect(validateSpec(ok)).not.toBeNull();
    const pie = {
      rtl: false,
      spec: { version: 1, type: "pie", title: "", slices: Array.from({ length: 21 }, () => ({ label: "a", value: 1 })) },
    };
    expect(validateSpec(pie)).toBeNull();
    const map = {
      rtl: false,
      spec: {
        version: 1,
        type: "skill_map",
        title: "",
        center: "c",
        have: Array(6).fill("s"),
        missing: [],
        legend: { have: "h", missing: "m" },
      },
    };
    expect(validateSpec(map)).toBeNull();
  });

  it("rejects wrong primitive types", () => {
    expect(validateSpec({ ...bar(), rtl: "false" })).toBeNull();
    expect(validateSpec({ ...bar(), spec: { ...bar().spec, version: "1" } })).toBeNull();
    expect(validateSpec({ ...bar(), spec: { ...bar().spec, points: [{ label: 1, value: 1 }] } })).toBeNull();
    expect(validateSpec({ ...bar(), spec: { ...bar().spec, title: null } })).toBeNull();
    expect(validateSpec(null)).toBeNull();
    expect(validateSpec("bar")).toBeNull();
    expect(validateSpec(undefined)).toBeNull();
  });

  it("drops fields the contract does not define", () => {
    const p = bar();
    (p.spec as Record<string, unknown>).html = "<b>x</b>";
    (p.spec.points[0] as Record<string, unknown>).href = "javascript:alert(1)";
    const spec = validateSpec(p);
    expect(spec).not.toBeNull();
    expect(spec).not.toHaveProperty("html");
    expect(JSON.stringify(spec)).not.toContain("javascript");
  });

  it("never throws, even on a hostile getter", () => {
    const hostile = {
      rtl: false,
      get spec(): unknown {
        throw new Error("boom");
      },
    };
    expect(() => validateSpec(hostile)).not.toThrow();
    expect(validateSpec(hostile)).toBeNull();
  });

  it("payloadRtl reads rtl defensively", () => {
    expect(payloadRtl({ rtl: true })).toBe(true);
    expect(payloadRtl({ rtl: "true" })).toBe(false);
    expect(payloadRtl([1, 2])).toBe(false);
    expect(payloadRtl(null)).toBe(false);
  });

  it("limits every non-title string to 300 code points", () => {
    const p = bar();
    p.spec.points[0]!.label = "x".repeat(300);
    expect(validateSpec(p)).not.toBeNull();
    p.spec.points[0]!.label = "x".repeat(301);
    expect(validateSpec(p)).toBeNull();
    // Astral characters count once each.
    p.spec.points[0]!.label = "😀".repeat(300);
    expect(validateSpec(p)).not.toBeNull();
    p.spec.points[0]!.label = "😀".repeat(301);
    expect(validateSpec(p)).toBeNull();
  });

  it("refuses a huge string quickly", () => {
    const p = bar();
    p.spec.points[0]!.label = "x".repeat(5_000_000);
    const t0 = performance.now();
    expect(validateSpec(p)).toBeNull();
    expect(performance.now() - t0).toBeLessThan(50);
  });
});

describe("one-line, bounded strings in every field", () => {
  type Mutate = (spec: Record<string, unknown>, s: string) => void;
  const tableP = () => ({
    rtl: false,
    spec: { version: 1, type: "table", title: "t", columns: ["a", "b"], rows: [["x", 1]] } as Record<string, unknown>,
  });
  const mapP = () => ({
    rtl: false,
    spec: {
      version: 1,
      type: "skill_map",
      title: "t",
      center: "c",
      have: ["h"],
      missing: ["m"],
      legend: { have: "h", missing: "m" },
    } as Record<string, unknown>,
  });
  const pieP = () => ({ rtl: false, spec: { version: 1, type: "pie", title: "t", slices: [{ label: "a", value: 1 }] } as Record<string, unknown> });
  const unavailableP = () => ({ rtl: false, spec: { version: 1, type: "unavailable", title: "t", reason: "r" } as Record<string, unknown> });

  const cases: [string, () => { rtl: boolean; spec: Record<string, unknown> }, Mutate][] = [
    ["title", () => bar() as never, (sp, s) => (sp.title = s)],
    ["category_label", () => bar() as never, (sp, s) => (sp.category_label = s)],
    ["value_label", () => bar() as never, (sp, s) => (sp.value_label = s)],
    ["point label", () => bar() as never, (sp, s) => ((sp.points as { label: string }[])[0]!.label = s)],
    ["slice label", pieP, (sp, s) => ((sp.slices as { label: string }[])[0]!.label = s)],
    ["column", tableP, (sp, s) => ((sp.columns as string[])[0] = s)],
    ["string cell", tableP, (sp, s) => ((sp.rows as unknown[][])[0]![0] = s)],
    ["current", () => pathway() as never, (sp, s) => (sp.current = s)],
    ["carried skill", () => pathway() as never, (sp, s) => ((sp.carried_skills as string[])[0] = s)],
    ["destination name", () => pathway() as never, (sp, s) => ((sp.destinations as { name: string }[])[0]!.name = s)],
    ["relation", () => pathway() as never, (sp, s) => ((sp.destinations as { relation: string }[])[0]!.relation = s)],
    ["skill to learn", () => pathway() as never, (sp, s) => ((sp.destinations as { skills_to_learn: string[] }[])[0]!.skills_to_learn[0] = s)],
    ["pathway legend", () => pathway() as never, (sp, s) => ((sp.legend as { learn: string }).learn = s)],
    ["center", mapP, (sp, s) => (sp.center = s)],
    ["have", mapP, (sp, s) => ((sp.have as string[])[0] = s)],
    ["missing", mapP, (sp, s) => ((sp.missing as string[])[0] = s)],
    ["skill map legend", mapP, (sp, s) => ((sp.legend as { have: string }).have = s)],
    ["unavailable reason", unavailableP, (sp, s) => (sp.reason = s)],
  ];

  it.each(cases)("%s: accepts one line, refuses \\n, \\r, \\t and over-long text", (name, make, mutate) => {
    const ok = make();
    mutate(ok.spec, "fine text");
    expect(validateSpec(ok)).not.toBeNull();
    for (const bad of ["a\nb", "a\rb", "a\tb", "x".repeat(name === "title" ? 201 : 301)]) {
      const p = make();
      mutate(p.spec, bad);
      expect(validateSpec(p), JSON.stringify(bad.slice(0, 8))).toBeNull();
    }
  });
});

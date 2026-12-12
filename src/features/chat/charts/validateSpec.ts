import type {
  CategoryChartSpec,
  ChartPoint,
  ChartSpec,
  PathwayChartSpec,
  PathwayDestination,
  SkillMapChartSpec,
  SliceChartSpec,
  TableCell,
  TableChartSpec,
  UnavailableChartSpec,
} from "@/types/api";

/**
 * Strict runtime validation of a chart payload against chart spec v1
 * (contracts/chart-spec-v1/README.md §2). A chart payload is agent output, so it
 * is untrusted: anything that is not exactly a v1 spec returns `null` and is shown
 * as the "unavailable" note. Never throws.
 *
 * On success the result is a fresh object holding only the fields the contract
 * defines, so nothing unexpected that rode along in the payload reaches a renderer.
 */

export const TITLE_MAX = 200;
/** Every other spec string, in code points. */
export const STRING_MAX = 300;
export const POINTS_MAX = 50;
export const SLICES_MAX = 20;
export const COLUMNS_MAX = 8;
export const ROWS_MAX = 15;
export const CARRIED_MAX = 4;
export const DESTINATIONS_MAX = 3;
export const LEARN_MAX = 4;
export const SKILL_MAP_SIDE_MAX = 5;

type Obj = Record<string, unknown>;

function isObject(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Length in code points, matching the backend's Python `len`. */
function codePointLength(s: string): number {
  return Array.from(s).length;
}

const LINE_BREAK_OR_TAB = /[\n\r\t]/;

/**
 * A spec string: one line (no \n, \r or \t) of at most `max` code points
 * (contract §2). The UTF-16 length bounds the code-point count from above and
 * below, so an oversized string is refused before it is ever walked.
 */
function isText(v: unknown, max = STRING_MAX): v is string {
  if (typeof v !== "string") return false;
  if (v.length > 2 * max) return false;
  if (LINE_BREAK_OR_TAB.test(v)) return false;
  return v.length <= max || codePointLength(v) <= max;
}

function isNonEmpty(v: unknown): v is string {
  return isText(v) && v.trim().length > 0;
}

function stringList(v: unknown, min: number, max: number): string[] | null {
  if (!Array.isArray(v) || v.length < min || v.length > max) return null;
  return v.every((s) => isText(s)) ? [...(v as string[])] : null;
}

function points(v: unknown, max: number): ChartPoint[] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > max) return null;
  const out: ChartPoint[] = [];
  for (const p of v) {
    if (!isObject(p) || !isText(p.label) || !isFiniteNumber(p.value)) return null;
    out.push({ label: p.label, value: p.value });
  }
  return out;
}

function category(s: Obj, type: CategoryChartSpec["type"], title: string): CategoryChartSpec | null {
  if (!isText(s.category_label) || !isText(s.value_label)) return null;
  const pts = points(s.points, POINTS_MAX);
  if (!pts) return null;
  return { version: 1, type, title, category_label: s.category_label, value_label: s.value_label, points: pts };
}

function slices(s: Obj, type: SliceChartSpec["type"], title: string): SliceChartSpec | null {
  const pts = points(s.slices, SLICES_MAX);
  if (!pts) return null;
  if (pts.some((p) => p.value < 0) || !pts.some((p) => p.value > 0)) return null;
  return { version: 1, type, title, slices: pts };
}

function table(s: Obj, title: string): TableChartSpec | null {
  const columns = stringList(s.columns, 1, COLUMNS_MAX);
  if (!columns || !Array.isArray(s.rows) || s.rows.length > ROWS_MAX) return null;
  const rows: TableCell[][] = [];
  for (const row of s.rows) {
    if (!Array.isArray(row) || row.length !== columns.length) return null;
    const cells: TableCell[] = [];
    for (const cell of row) {
      if (cell === null || isText(cell) || isFiniteNumber(cell)) cells.push(cell);
      else return null;
    }
    rows.push(cells);
  }
  return { version: 1, type: "table", title, columns, rows };
}

function pathway(s: Obj, title: string): PathwayChartSpec | null {
  if (!isNonEmpty(s.current)) return null;
  const carried = stringList(s.carried_skills, 0, CARRIED_MAX);
  if (!carried) return null;
  if (!Array.isArray(s.destinations) || s.destinations.length < 1 || s.destinations.length > DESTINATIONS_MAX) {
    return null;
  }
  const destinations: PathwayDestination[] = [];
  for (const d of s.destinations) {
    if (!isObject(d) || !isNonEmpty(d.name) || !isText(d.relation)) return null;
    const learn = stringList(d.skills_to_learn, 0, LEARN_MAX);
    if (!learn) return null;
    destinations.push({ name: d.name, relation: d.relation, skills_to_learn: learn });
  }
  const legend = s.legend;
  if (!isObject(legend) || !isText(legend.carried) || !isText(legend.learn)) return null;
  return {
    version: 1,
    type: "pathway",
    title,
    current: s.current,
    carried_skills: carried,
    destinations,
    legend: { carried: legend.carried, learn: legend.learn },
  };
}

function skillMap(s: Obj, title: string): SkillMapChartSpec | null {
  if (!isNonEmpty(s.center)) return null;
  const have = stringList(s.have, 0, SKILL_MAP_SIDE_MAX);
  const missing = stringList(s.missing, 0, SKILL_MAP_SIDE_MAX);
  if (!have || !missing || have.length + missing.length < 1) return null;
  const legend = s.legend;
  if (!isObject(legend) || !isText(legend.have) || !isText(legend.missing)) return null;
  return {
    version: 1,
    type: "skill_map",
    title,
    center: s.center,
    have,
    missing,
    legend: { have: legend.have, missing: legend.missing },
  };
}

function unavailable(s: Obj, title: string): UnavailableChartSpec | null {
  if (!isText(s.reason)) return null;
  return { version: 1, type: "unavailable", title, reason: s.reason };
}

/** Validate one spec object (no payload envelope). */
export function validateSpecObject(spec: unknown): ChartSpec | null {
  if (!isObject(spec)) return null;
  if (spec.version !== 1) return null;
  const title = spec.title;
  if (!isText(title, TITLE_MAX)) return null;
  switch (spec.type) {
    case "bar":
    case "horizontal_bar":
    case "line":
      return category(spec, spec.type, title);
    case "pie":
    case "donut":
      return slices(spec, spec.type, title);
    case "table":
      return table(spec, title);
    case "pathway":
      return pathway(spec, title);
    case "skill_map":
      return skillMap(spec, title);
    case "unavailable":
      return unavailable(spec, title);
    default:
      return null;
  }
}

/**
 * Validate a whole chart payload (`{chart_type?, rtl, spec, plotly_json?}`).
 * Returns the spec, or `null` when the payload must show the "unavailable" note.
 */
export function validateSpec(payload: unknown): ChartSpec | null {
  try {
    if (!isObject(payload)) return null;
    if (typeof payload.rtl !== "boolean") return null;
    const spec = validateSpecObject(payload.spec);
    if (!spec) return null;
    if ("chart_type" in payload && payload.chart_type !== undefined && payload.chart_type !== spec.type) {
      return null;
    }
    return spec;
  } catch {
    // A hostile getter or proxy cannot take the message down with it.
    return null;
  }
}

/** The payload's `rtl`, defaulting to LTR when the payload is malformed. */
export function payloadRtl(payload: unknown): boolean {
  try {
    return isObject(payload) && payload.rtl === true;
  } catch {
    return false;
  }
}

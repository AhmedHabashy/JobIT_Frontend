/**
 * The typed model every graph chart is drawn from. Layout functions
 * (`layoutPathway`, `layoutSkillMap`, and future knowledge or career-transition
 * graphs) are PURE: spec + width + rtl in, positioned nodes/edges out. The single
 * renderer (`GraphSvg`) draws any `GraphLayout`, so a new graph type is a new
 * layout function plus, at most, new entries in the style table.
 *
 * Coordinates are SVG user units in a viewBox of `width` x `height`, origin top
 * left. Layouts are computed left to right and mirrored with `mirrorLayout` for
 * right-to-left charts, so every layout gets RTL for free.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What a node stands for; the renderer's style table is keyed on it. */
export type GraphNodeKind =
  | "current" // pathway: the user's role
  | "destination" // pathway: a role they could move to
  | "carried" // pathway: a skill that carries over
  | "learn" // pathway: a skill to learn for a destination
  | "center" // skill map: the role
  | "have" // skill map: a skill the user has
  | "missing"; // skill map: a skill to build

export type GraphEdgeKind = "move" | "carried" | "learn" | "have" | "missing";

/** Wrapped text placed in a box: `lines` is what is drawn, `text` the full value. */
export interface BoxText {
  text: string;
  lines: string[];
  truncated: boolean;
  fontSize: number;
  lineHeight: number;
}

export interface GraphNode extends Rect {
  id: string;
  kind: GraphNodeKind;
  label: BoxText;
}

export interface EdgeLabel extends Rect {
  label: BoxText;
}

export interface GraphEdge {
  id: string;
  kind: GraphEdgeKind;
  from: string;
  to: string;
  /** Polyline from the source to the target, in order. */
  points: Point[];
  /** Draw an arrowhead at the last point. */
  arrow: boolean;
  label?: EdgeLabel;
}

export interface GraphLayout {
  width: number;
  height: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** True when the two rects share any area (touching edges do not count). */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** True when `r` lies inside [0, width] x [0, height]. */
export function rectInside(r: Rect, width: number, height: number): boolean {
  return r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height;
}

/** Mirror a left-to-right layout horizontally, for a right-to-left chart. */
export function mirrorLayout(layout: GraphLayout): GraphLayout {
  const w = layout.width;
  const flipRect = <T extends Rect>(r: T): T => ({ ...r, x: w - r.x - r.width });
  return {
    ...layout,
    nodes: layout.nodes.map(flipRect),
    edges: layout.edges.map((e) => ({
      ...e,
      points: e.points.map((p) => ({ x: w - p.x, y: p.y })),
      label: e.label ? flipRect(e.label) : undefined,
    })),
  };
}

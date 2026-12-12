import type { PathwayChartSpec } from "@/types/api";
import { clamp } from "@/features/chat/charts/text";
import { boxText, makeNode, textHeight, textWidth, type BoxStyle } from "@/features/chat/charts/graph/boxes";
import { mirrorLayout, type EdgeLabel, type GraphEdge, type GraphLayout, type GraphNode } from "@/features/chat/charts/graph/model";

/** Below this layout width the pathway stacks into one column. */
export const PATHWAY_NARROW_PX = 560;
/** The drawing never grows past this; wider containers centre it. */
export const PATHWAY_MAX_PX = 880;
export const PATHWAY_MIN_PX = 260;

const M = 8; // outer margin
const ROLE: BoxStyle = { fontSize: 13, maxLines: 3, padX: 10, padY: 8, fill: true };
const SKILL: BoxStyle = { fontSize: 12, maxLines: 2, padX: 8, padY: 5 };
const LABEL_FONT = 11;
const LABEL_LINES = 3;
const LABEL_PAD = 4;
const SPINE = 10; // x offset of the skill spine from its parent's start edge
const INDENT = 22; // x offset of skill chips from their parent's start edge
const CHIP_GAP = 6;
const BLOCK_GAP = 18;

interface Chips {
  nodes: GraphNode[];
  edges: GraphEdge[];
  bottom: number;
}

/**
 * Skill chips hung under `parent` on a spine: one per row, indented, each joined
 * to the spine by a short tick. Returns the chips, their edges and the bottom y.
 */
function hangChips(
  parent: GraphNode,
  skills: string[],
  idPrefix: string,
  kind: "carried" | "learn",
  maxRight: number,
): Chips {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const spineX = parent.x + SPINE;
  const chipX = parent.x + INDENT;
  let y = parent.y + parent.height + CHIP_GAP;
  skills.forEach((skill, i) => {
    const chip = makeNode(`${idPrefix}-${i}`, kind, skill, chipX, y, maxRight - chipX, SKILL);
    const mid = chip.y + chip.height / 2;
    nodes.push(chip);
    edges.push({
      id: `${parent.id}->${chip.id}`,
      kind,
      from: parent.id,
      to: chip.id,
      points: [
        { x: spineX, y: parent.y + parent.height },
        { x: spineX, y: mid },
        { x: chipX, y: mid },
      ],
      arrow: false,
    });
    y = chip.y + chip.height + CHIP_GAP;
  });
  return { nodes, edges, bottom: nodes.length > 0 ? y - CHIP_GAP : parent.y + parent.height };
}

/** A relation caption, sized to its wrapped text, or null when there is none. */
function relationLabel(text: string, maxWidth: number): EdgeLabel | null {
  if (!text.trim()) return null;
  const label = boxText(text, maxWidth - 2 * LABEL_PAD, LABEL_FONT, LABEL_LINES);
  return {
    label,
    x: 0,
    y: 0,
    width: Math.min(maxWidth, Math.ceil(textWidth(label)) + 2 * LABEL_PAD),
    height: textHeight(label) + 2,
  };
}

function moveEdge(from: GraphNode, to: GraphNode, points: { x: number; y: number }[], label: EdgeLabel | null): GraphEdge {
  return {
    id: `${from.id}->${to.id}`,
    kind: "move",
    from: from.id,
    to: to.id,
    points,
    arrow: true,
    ...(label ? { label } : {}),
  };
}

/**
 * Wide layout: the current role on the start side, destinations stacked on the far
 * side, and between them a trunk from which one elbow arrow runs to each
 * destination, its relation written above the arrow's last leg. Each column
 * stacks vertically and the relation captions live in the gap column, so no two
 * boxes can overlap by construction.
 */
function wide(spec: PathwayChartSpec, W: number): GraphLayout {
  const currentW = clamp(Math.round(W * 0.26), 130, 230);
  const destW = clamp(Math.round(W * 0.32), 150, 280);
  const currentX = M;
  const destX = W - M - destW;
  const trunkX = currentX + currentW + 18;
  const labelX0 = trunkX + 10;
  const labelMax = destX - 10 - labelX0;

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  // Right column first: it fixes where the arrows land.
  const dests: { node: GraphNode; label: EdgeLabel | null }[] = [];
  let cursor = M;
  let prevMid = -Infinity;
  spec.destinations.forEach((d, i) => {
    const node = makeNode(`dest-${i}`, "destination", d.name, destX, 0, destW, ROLE);
    const label = relationLabel(d.relation, labelMax);
    const lh = label ? label.height + 4 : 0;
    // The caption sits above the arrow's last leg, which runs at the box middle:
    // keep it below the top margin and clear of the previous arrow.
    const top = Math.max(cursor, M + lh - node.height / 2, prevMid + 8 + lh - node.height / 2);
    node.y = top;
    const mid = top + node.height / 2;
    if (label) {
      label.x = destX - 10 - label.width;
      label.y = mid - 4 - label.height;
    }
    nodes.push(node);
    dests.push({ node, label });
    const chips = hangChips(node, d.skills_to_learn, `learn-${i}`, "learn", W - M);
    nodes.push(...chips.nodes);
    edges.push(...chips.edges);
    cursor = chips.bottom + BLOCK_GAP;
    prevMid = mid;
  });
  const rightBottom = cursor - BLOCK_GAP;

  // Left column: the current role, centred on the destinations' arrows.
  const firstMid = dests[0]!.node.y + dests[0]!.node.height / 2;
  const last = dests[dests.length - 1]!.node;
  const lastMid = last.y + last.height / 2;
  const current = makeNode("current", "current", spec.current, currentX, 0, currentW, ROLE);
  current.y = Math.max(M, (firstMid + lastMid) / 2 - current.height / 2);
  nodes.unshift(current);
  const carried = hangChips(current, spec.carried_skills, "carried", "carried", currentX + currentW);
  nodes.push(...carried.nodes);
  edges.unshift(...carried.edges);

  const curMid = current.y + current.height / 2;
  for (const { node, label } of dests) {
    const mid = node.y + node.height / 2;
    edges.push(
      moveEdge(
        current,
        node,
        [
          { x: currentX + currentW, y: curMid },
          { x: trunkX, y: curMid },
          { x: trunkX, y: mid },
          { x: destX, y: mid },
        ],
        label,
      ),
    );
  }

  return { width: W, height: Math.ceil(Math.max(rightBottom, carried.bottom) + M), nodes, edges };
}

/**
 * Narrow layout: one column. The current role across the top, its carried skills
 * hanging below it, then each destination (relation caption above it) reached by
 * an elbow arrow from a trunk on the start side.
 */
function narrow(spec: PathwayChartSpec, W: number): GraphLayout {
  const colW = W - 2 * M;
  const trunkX = M + 12;
  const destX = M + 30;
  const destW = W - M - destX;

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const current = makeNode("current", "current", spec.current, M, M, colW, ROLE);
  nodes.push(current);
  // Carried chips hang from a spine right of the trunk, so the two never cross.
  const carriedParent = { ...current, x: destX - SPINE };
  const carried = hangChips(carriedParent, spec.carried_skills, "carried", "carried", W - M);
  nodes.push(...carried.nodes);
  edges.push(...carried.edges);

  let cursor = carried.bottom + 14;
  spec.destinations.forEach((d, i) => {
    const label = relationLabel(d.relation, destW);
    if (label) {
      label.x = destX;
      label.y = cursor;
      cursor += label.height + 4;
    }
    const node = makeNode(`dest-${i}`, "destination", d.name, destX, cursor, destW, ROLE);
    const mid = node.y + node.height / 2;
    nodes.push(node);
    edges.push(
      moveEdge(
        current,
        node,
        [
          { x: trunkX, y: current.y + current.height },
          { x: trunkX, y: mid },
          { x: destX, y: mid },
        ],
        label,
      ),
    );
    const chips = hangChips(node, d.skills_to_learn, `learn-${i}`, "learn", W - M);
    nodes.push(...chips.nodes);
    edges.push(...chips.edges);
    cursor = chips.bottom + 14;
  });

  return { width: W, height: Math.ceil(cursor - 14 + M), nodes, edges };
}

/**
 * Position a pathway for a container `width` px wide. Pure; mirrored when `rtl`.
 * The layout's own width is the container's, clamped to [260, 880].
 */
export function layoutPathway(spec: PathwayChartSpec, width: number, rtl: boolean): GraphLayout {
  const W = Math.round(clamp(width, PATHWAY_MIN_PX, PATHWAY_MAX_PX));
  const layout = W < PATHWAY_NARROW_PX ? narrow(spec, W) : wide(spec, W);
  return rtl ? mirrorLayout(layout) : layout;
}

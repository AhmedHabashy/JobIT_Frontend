import type { SkillMapChartSpec } from "@/types/api";
import { clamp } from "@/features/chat/charts/text";
import { makeNode, type BoxStyle } from "@/features/chat/charts/graph/boxes";
import { mirrorLayout, type GraphEdge, type GraphLayout, type GraphNode } from "@/features/chat/charts/graph/model";

export const SKILL_MAP_MAX_PX = 820;
export const SKILL_MAP_MIN_PX = 260;
export const SKILL_MAP_NARROW_PX = 480;

const M = 8;
const ROW_GAP = 8;

/**
 * Position a skill map for a container `width` px wide. Pure; mirrored when `rtl`.
 *
 * Three columns: skills the user has on the start side, the role in the middle,
 * skills to build on the far side. Each side's chips stack vertically, aligned to
 * the edge facing the role, and a line joins each chip to the role. The role box
 * is centred vertically on the taller column.
 */
export function layoutSkillMap(spec: SkillMapChartSpec, width: number, rtl: boolean): GraphLayout {
  const W = Math.round(clamp(width, SKILL_MAP_MIN_PX, SKILL_MAP_MAX_PX));
  const narrow = W < SKILL_MAP_NARROW_PX;
  const gap = narrow ? 18 : 44;
  const inner = W - 2 * M - 2 * gap;
  const centerW = clamp(Math.round(inner * (narrow ? 0.34 : 0.28)), 88, 200);
  const sideW = Math.floor((inner - centerW) / 2);
  const leftX = M;
  const centerX = M + sideW + gap;
  const rightX = centerX + centerW + gap;

  const chip: BoxStyle = { fontSize: narrow ? 11 : 12, maxLines: 2, padX: narrow ? 6 : 8, padY: 5 };
  const role: BoxStyle = { fontSize: narrow ? 11 : 13, maxLines: 4, padX: narrow ? 5 : 8, padY: 9, fill: true };

  const column = (skills: string[], kind: "have" | "missing", alignEnd: boolean): GraphNode[] =>
    skills.map((s, i) => {
      const n = makeNode(`${kind}-${i}`, kind, s, 0, 0, sideW, chip);
      // Align each chip to the edge that faces the role.
      n.x = alignEnd ? leftX + sideW - n.width : rightX;
      return n;
    });
  const have = column(spec.have, "have", true);
  const missing = column(spec.missing, "missing", false);
  const center = makeNode("center", "center", spec.center, centerX, 0, centerW, role);

  const stackHeight = (ns: GraphNode[]) =>
    ns.reduce((h, n) => h + n.height, 0) + Math.max(0, ns.length - 1) * ROW_GAP;
  const contentH = Math.max(stackHeight(have), stackHeight(missing), center.height);

  const stack = (ns: GraphNode[]) => {
    let y = M + (contentH - stackHeight(ns)) / 2;
    for (const n of ns) {
      n.y = y;
      y += n.height + ROW_GAP;
    }
  };
  stack(have);
  stack(missing);
  center.y = M + (contentH - center.height) / 2;

  // Spread the line ends down the role's side so lines fan in rather than meet.
  const edges: GraphEdge[] = [];
  const join = (ns: GraphNode[], kind: "have" | "missing", fromEnd: boolean) =>
    ns.forEach((n, i) => {
      const y = center.y + ((i + 1) / (ns.length + 1)) * center.height;
      edges.push({
        id: `${n.id}->center`,
        kind,
        from: n.id,
        to: center.id,
        points: [
          { x: fromEnd ? n.x + n.width : n.x, y: n.y + n.height / 2 },
          { x: fromEnd ? center.x : center.x + center.width, y },
        ],
        arrow: false,
      });
    });
  join(have, "have", true);
  join(missing, "missing", false);

  const layout: GraphLayout = {
    width: W,
    height: Math.ceil(contentH + 2 * M),
    nodes: [center, ...have, ...missing],
    edges,
  };
  return rtl ? mirrorLayout(layout) : layout;
}

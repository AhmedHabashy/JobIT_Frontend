import type { GraphEdgeKind, GraphNodeKind } from "@/features/chat/charts/graph/model";
import { CHART_COLORS } from "@/features/chat/charts/palette";

export interface NodeStyle {
  fill: string;
  stroke: string;
  text: string;
  weight: number;
  radius: number;
}

/** One style per node kind. A new graph type adds its kinds here. */
export const NODE_STYLES: Record<GraphNodeKind, NodeStyle> = {
  current: { fill: CHART_COLORS.navy, stroke: CHART_COLORS.navy, text: "#ffffff", weight: 600, radius: 8 },
  center: { fill: CHART_COLORS.navy, stroke: CHART_COLORS.navy, text: "#ffffff", weight: 600, radius: 8 },
  destination: { fill: CHART_COLORS.green, stroke: CHART_COLORS.green, text: "#ffffff", weight: 600, radius: 8 },
  carried: { fill: CHART_COLORS.greenTint, stroke: CHART_COLORS.green, text: CHART_COLORS.ink, weight: 500, radius: 6 },
  have: { fill: CHART_COLORS.greenTint, stroke: CHART_COLORS.green, text: CHART_COLORS.ink, weight: 500, radius: 6 },
  learn: { fill: CHART_COLORS.goldTint, stroke: CHART_COLORS.gold, text: CHART_COLORS.ink, weight: 500, radius: 6 },
  missing: { fill: CHART_COLORS.goldTint, stroke: CHART_COLORS.gold, text: CHART_COLORS.ink, weight: 500, radius: 6 },
};

export const EDGE_STYLES: Record<GraphEdgeKind, { stroke: string; width: number }> = {
  move: { stroke: CHART_COLORS.navy, width: 1.75 },
  carried: { stroke: CHART_COLORS.green, width: 1.25 },
  have: { stroke: CHART_COLORS.green, width: 1.25 },
  learn: { stroke: CHART_COLORS.gold, width: 1.25 },
  missing: { stroke: CHART_COLORS.gold, width: 1.25 },
};

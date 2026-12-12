/**
 * Chart colours, from the app's "Nile & Limestone" palette (tailwind.config.ts,
 * specs/001-jobit-web-app/design-refresh.md). Marks carry these; text always uses
 * the ink tokens, never a series colour.
 */
export const CHART_COLORS = {
  navy: "#123a5a", // Nile lapis: single-series marks, current role, arrows
  gold: "#c6892b", // Egyptian gold: skills to learn / build
  green: "#2e7d5b", // palm green: destinations, skills carried / held
  blue: "#1e5687",
  brown: "#8a5e15",
  greenTint: "#e3f1ea",
  goldTint: "#f8edda",
  ink: "#111726", // on-surface
  inkMuted: "#3c4656",
  axis: "#5f6b7d", // on-surface-variant
  grid: "#e2e7f0",
  other: "#b8c1cf", // neutral for slices past the categorical palette
} as const;

/**
 * Categorical order for slices, fixed and never cycled: slice i always gets entry
 * i. Adjacent pairs pass the dataviz validator's CVD-separation and normal-vision
 * checks (the brand navy/green sit outside its lightness and chroma bands; the
 * legend and tooltips carry identity alongside colour). Slices past
 * the end share the neutral `other` grey and rely on the legend and tooltip.
 */
export const CATEGORICAL = [
  CHART_COLORS.navy,
  CHART_COLORS.gold,
  CHART_COLORS.green,
  CHART_COLORS.blue,
  CHART_COLORS.brown,
  "#6f93b5",
  "#e0b867",
] as const;

export function categoricalColor(i: number): string {
  return CATEGORICAL[i] ?? CHART_COLORS.other;
}

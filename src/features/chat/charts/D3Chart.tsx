import { useMemo } from "react";
import type { PathwayChartSpec, SkillMapChartSpec, SliceChartSpec } from "@/types/api";
import SliceChart from "@/features/chat/charts/SliceChart";
import { GraphLegend, GraphSvg } from "@/features/chat/charts/graph/GraphSvg";
import { layoutPathway } from "@/features/chat/charts/graph/layoutPathway";
import { layoutSkillMap } from "@/features/chat/charts/graph/layoutSkillMap";

export type D3Spec = SliceChartSpec | PathwayChartSpec | SkillMapChartSpec;

function PathwayChart({ spec, width, rtl }: { spec: PathwayChartSpec; width: number; rtl: boolean }) {
  const layout = useMemo(() => layoutPathway(spec, width, rtl), [spec, width, rtl]);
  return (
    <>
      <GraphSvg layout={layout} title={spec.title} />
      <GraphLegend
        items={[
          { kind: "carried", caption: spec.legend.carried },
          { kind: "learn", caption: spec.legend.learn },
        ]}
      />
    </>
  );
}

function SkillMapChart({ spec, width, rtl }: { spec: SkillMapChartSpec; width: number; rtl: boolean }) {
  const layout = useMemo(() => layoutSkillMap(spec, width, rtl), [spec, width, rtl]);
  return (
    <>
      <GraphSvg layout={layout} title={spec.title} />
      <GraphLegend
        items={[
          { kind: "have", caption: spec.legend.have },
          { kind: "missing", caption: spec.legend.missing },
        ]}
      />
    </>
  );
}

/**
 * The charts drawn with D3 modules in React SVG: pie/donut and the graphs.
 * Lazily loaded as one chunk, separate from Observable Plot.
 */
export default function D3Chart({ spec, width, rtl }: { spec: D3Spec; width: number; rtl: boolean }) {
  switch (spec.type) {
    case "pie":
    case "donut":
      return <SliceChart spec={spec} width={width} rtl={rtl} />;
    case "pathway":
      return <PathwayChart spec={spec} width={width} rtl={rtl} />;
    case "skill_map":
      return <SkillMapChart spec={spec} width={width} rtl={rtl} />;
  }
}

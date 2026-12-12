import { Component, lazy, Suspense, useMemo, type ReactNode } from "react";
import type { Chart, ChartSpec } from "@/types/api";
import { payloadRtl, validateSpec } from "@/features/chat/charts/validateSpec";
import { ChartFrame, ChartSpinner } from "@/features/chat/charts/ChartFrame";
import { TableChart } from "@/features/chat/charts/TableChart";
import { UnavailableNote } from "@/features/chat/charts/UnavailableNote";

// Chart code is lazy-loaded so it stays out of the main bundle: Observable Plot
// for bar/line, d3-shape + the graph layouts for pie/donut/pathway/skill_map.
const PlotChart = lazy(() => import("@/features/chat/charts/PlotChart"));
const D3Chart = lazy(() => import("@/features/chat/charts/D3Chart"));

/** Any render error (or a chunk that fails to load) shows the unavailable note. */
class ChartErrorBoundary extends Component<{ rtl: boolean; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <UnavailableNote rtl={this.props.rtl} /> : this.props.children;
  }
}

function body(spec: Exclude<ChartSpec, { type: "unavailable" }>, width: number, rtl: boolean): ReactNode {
  switch (spec.type) {
    case "table":
      return <TableChart spec={spec} />;
    case "bar":
    case "horizontal_bar":
    case "line":
      return (
        <Suspense fallback={<ChartSpinner />}>
          <PlotChart spec={spec} width={width} rtl={rtl} />
        </Suspense>
      );
    default:
      return (
        <Suspense fallback={<ChartSpinner />}>
          <D3Chart spec={spec} width={width} rtl={rtl} />
        </Suspense>
      );
  }
}

/**
 * Renders one chart payload. THE single render path for both live `chart` SSE
 * frames and stored `charts[]` from history, which share the payload shape
 * (Constitution Principle II; contracts/chart-spec-v1/README.md §1).
 *
 * The payload is agent output and untrusted: it is validated first, and anything
 * that is not a valid v1 spec (including a legacy payload carrying only
 * `plotly_json`) shows the bilingual "unavailable" note. It never throws and
 * never blanks the message. `rtl` comes from the payload, not the app language.
 */
export function ChartRenderer({ chart, fallbackWidth }: { chart: Chart; fallbackWidth?: number }) {
  const spec = useMemo(() => validateSpec(chart), [chart]);
  const rtl = payloadRtl(chart);

  if (!spec) return <UnavailableNote rtl={rtl} />;
  if (spec.type === "unavailable") return <UnavailableNote rtl={rtl} title={spec.title} />;

  return (
    <ChartErrorBoundary rtl={rtl}>
      <ChartFrame rtl={rtl} title={spec.title} type={spec.type} fallbackWidth={fallbackWidth}>
        {(width) => body(spec, width, rtl)}
      </ChartFrame>
    </ChartErrorBoundary>
  );
}

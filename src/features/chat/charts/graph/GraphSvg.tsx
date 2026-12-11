import { useId } from "react";
import type { BoxText, GraphLayout, GraphNode, GraphNodeKind, Rect } from "@/features/chat/charts/graph/model";
import { CHART_COLORS } from "@/features/chat/charts/palette";
import { EDGE_STYLES, NODE_STYLES } from "@/features/chat/charts/graph/styles";

/** Lines of wrapped text, centred in `box`. Text nodes only: never markup. */
function BoxLines({ box, label, color, weight }: { box: Rect; label: BoxText; color: string; weight: number }) {
  const cx = box.x + box.width / 2;
  const top = box.y + box.height / 2 - (label.lines.length * label.lineHeight) / 2;
  return (
    <text
      x={cx}
      textAnchor="middle"
      fontSize={label.fontSize}
      fontWeight={weight}
      fill={color}
      // Each line's baseline sits ~0.78 of a line below its top.
      dominantBaseline="alphabetic"
    >
      {label.lines.map((line, i) => (
        <tspan key={i} x={cx} y={top + i * label.lineHeight + label.lineHeight * 0.76}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function NodeBox({ node }: { node: GraphNode }) {
  const s = NODE_STYLES[node.kind];
  return (
    <g data-node={node.id} data-kind={node.kind}>
      <title>{node.label.text}</title>
      <rect
        x={node.x}
        y={node.y}
        width={node.width}
        height={node.height}
        rx={s.radius}
        fill={s.fill}
        stroke={s.stroke}
        strokeWidth={1}
      />
      <BoxLines box={node} label={node.label} color={s.text} weight={s.weight} />
    </g>
  );
}

/**
 * Draws any `GraphLayout` (pathway, skill map, and future graph types) as a
 * React SVG. The viewBox is the layout's own size and the SVG scales to its
 * container, so a layout computed for one width still fits if the container
 * changes before the next measure.
 */
export function GraphSvg({ layout, title }: { layout: GraphLayout; title: string }) {
  // useId returns ":r1:"-style ids; url(#…) needs a plain token.
  const markerId = `arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      className="jobit-chart-svg block mx-auto"
      role="img"
      aria-label={title || undefined}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width="100%"
      style={{ maxWidth: layout.width, height: "auto", direction: "ltr" }}
      fontFamily="Geist, system-ui, sans-serif"
    >
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 10 10"
          refX="10"
          refY="5"
          markerWidth="8"
          markerHeight="8"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M0,0 L10,5 L0,10 z" fill={CHART_COLORS.navy} />
        </marker>
      </defs>
      <g data-layer="edges" fill="none">
        {layout.edges.map((e) => {
          const s = EDGE_STYLES[e.kind];
          const d = e.points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
          return (
            <path
              key={e.id}
              data-edge={e.id}
              data-kind={e.kind}
              d={d}
              stroke={s.stroke}
              strokeWidth={s.width}
              strokeLinejoin="round"
              strokeLinecap="round"
              markerEnd={e.arrow ? `url(#${markerId})` : undefined}
            />
          );
        })}
      </g>
      <g data-layer="edge-labels">
        {layout.edges.map((e) =>
          e.label ? (
            <g key={e.id} data-edge-label={e.id}>
              <title>{e.label.label.text}</title>
              <rect
                x={e.label.x}
                y={e.label.y}
                width={e.label.width}
                height={e.label.height}
                rx={3}
                fill="#ffffff"
                fillOpacity={0.92}
              />
              <BoxLines box={e.label} label={e.label.label} color={CHART_COLORS.inkMuted} weight={500} />
            </g>
          ) : null,
        )}
      </g>
      <g data-layer="nodes">
        {layout.nodes.map((n) => (
          <NodeBox key={n.id} node={n} />
        ))}
      </g>
    </svg>
  );
}

/** Legend under a graph: a swatch shaped like the chip, then the caption. */
export function GraphLegend({ items }: { items: { kind: GraphNodeKind; caption: string }[] }) {
  const shown = items.filter((i) => i.caption.trim());
  if (shown.length === 0) return null;
  return (
    <ul className="flex flex-wrap justify-center gap-x-md gap-y-xs px-sm pb-sm pt-xs text-[12px] text-on-surface-variant">
      {shown.map((item) => {
        const s = NODE_STYLES[item.kind];
        return (
          <li key={item.kind} className="flex items-center gap-xs">
            <span
              aria-hidden="true"
              className="inline-block h-[12px] w-[18px] rounded-[3px]"
              style={{ background: s.fill, border: `1px solid ${s.stroke}` }}
            />
            <span>{item.caption}</span>
          </li>
        );
      })}
    </ul>
  );
}

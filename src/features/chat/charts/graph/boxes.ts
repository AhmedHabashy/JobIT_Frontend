import { estimateTextWidth, wrapText } from "@/features/chat/charts/text";
import type { BoxText, GraphNode, GraphNodeKind } from "@/features/chat/charts/graph/model";

export const LINE_HEIGHT = 1.3;

export interface BoxStyle {
  fontSize: number;
  maxLines: number;
  padX: number;
  padY: number;
  /** Narrowest the box may be (it still never exceeds the available width). */
  minWidth?: number;
  /** Take the full available width instead of shrinking to the text. */
  fill?: boolean;
}

/** Wrap `text` into at most `maxLines` lines of `innerWidth` px. */
export function boxText(text: string, innerWidth: number, fontSize: number, maxLines: number): BoxText {
  const wrapped = wrapText(text, Math.max(innerWidth, fontSize), fontSize, maxLines);
  return {
    text,
    lines: wrapped.lines.length > 0 ? wrapped.lines : [""],
    truncated: wrapped.truncated,
    fontSize,
    lineHeight: Math.round(fontSize * LINE_HEIGHT),
  };
}

/** Height of a block of wrapped text, without padding. */
export function textHeight(t: BoxText): number {
  return t.lines.length * t.lineHeight;
}

/** Widest line of wrapped text, estimated. */
export function textWidth(t: BoxText): number {
  return Math.max(0, ...t.lines.map((l) => estimateTextWidth(l, t.fontSize)));
}

/**
 * A node sized to its text: as narrow as its longest wrapped line (plus padding),
 * never wider than `maxWidth`. `x`, `y` are the top-left corner.
 */
export function makeNode(
  id: string,
  kind: GraphNodeKind,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  style: BoxStyle,
): GraphNode {
  const label = boxText(text, maxWidth - 2 * style.padX, style.fontSize, style.maxLines);
  const natural = Math.ceil(textWidth(label)) + 2 * style.padX;
  const width = style.fill ? maxWidth : Math.min(maxWidth, Math.max(style.minWidth ?? 0, natural));
  const height = textHeight(label) + 2 * style.padY;
  return { id, kind, label, x, y, width, height };
}

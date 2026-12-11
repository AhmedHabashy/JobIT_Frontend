/**
 * Text helpers shared by every chart renderer: number formatting and a
 * deterministic text-width estimate for wrapping and truncation.
 *
 * Widths are ESTIMATED from character classes rather than measured in the DOM, so
 * layouts are pure functions (testable in jsdom, stable between renders). The
 * estimate errs wide, so a label sized by it fits in the real font.
 */

const NUMBER_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** A spec number for display: at most one decimal, grouped, never rescaled. */
export function formatValue(value: number): string {
  // Avoid "-0" for tiny negatives that round to zero.
  const rounded = Math.round(value * 10) / 10;
  return NUMBER_FORMAT.format(rounded === 0 ? 0 : rounded);
}

export const ELLIPSIS = "…";

const NARROW = new Set(Array.from("iIl.,:;|!'()[]{} /\\-`"));
const WIDE = new Set(Array.from("mwMW@%&"));

/** Estimated advance width of one character, in ems. */
function charEm(ch: string): number {
  if (NARROW.has(ch)) return 0.32;
  if (WIDE.has(ch)) return 0.88;
  if (/[A-Z0-9]/.test(ch)) return 0.64;
  // Arabic letters, Latin lowercase and everything else.
  return 0.56;
}

/** Estimated rendered width of `text` at `fontSize` px. */
export function estimateTextWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const ch of text) em += charEm(ch);
  return em * fontSize;
}

export interface FittedText {
  text: string;
  truncated: boolean;
}

/** Cut `text` to fit `maxWidth` px, ending in an ellipsis when it had to be cut. */
export function truncateToWidth(text: string, maxWidth: number, fontSize: number): FittedText {
  if (estimateTextWidth(text, fontSize) <= maxWidth) return { text, truncated: false };
  const budget = maxWidth - estimateTextWidth(ELLIPSIS, fontSize);
  let out = "";
  let width = 0;
  for (const ch of text) {
    const w = charEm(ch) * fontSize;
    if (width + w > budget) break;
    out += ch;
    width += w;
  }
  return { text: out.trimEnd() + ELLIPSIS, truncated: true };
}

export interface WrappedText {
  lines: string[];
  truncated: boolean;
}

/**
 * Greedy word wrap into at most `maxLines` lines of `maxWidth` px. A word longer
 * than a line is broken by character. Text that does not fit ends the last line
 * with an ellipsis and reports `truncated` (callers then carry the full text in a
 * `<title>`).
 */
export function wrapText(text: string, maxWidth: number, fontSize: number, maxLines: number): WrappedText {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lines: [], truncated: false };

  const lines: string[] = [];
  let current = "";
  const fits = (s: string) => estimateTextWidth(s, fontSize) <= maxWidth;

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (fits(candidate)) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    // A word that alone overflows the line is broken by character.
    let rest = word;
    while (!fits(rest)) {
      let head = "";
      for (const ch of rest) {
        if (!fits(head + ch)) break;
        head += ch;
      }
      if (!head) head = Array.from(rest)[0] ?? "";
      lines.push(head);
      rest = rest.slice(head.length);
    }
    current = rest;
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) return { lines, truncated: false };
  const kept = lines.slice(0, maxLines);
  let chars = Array.from(kept[maxLines - 1] ?? "");
  while (chars.length > 0 && !fits(chars.join("") + ELLIPSIS)) chars = chars.slice(0, -1);
  kept[maxLines - 1] = chars.join("").trimEnd() + ELLIPSIS;
  return { lines: kept, truncated: true };
}

/** Clamp `v` into [lo, hi]. */
export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

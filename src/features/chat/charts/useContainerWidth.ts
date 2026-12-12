import { useLayoutEffect, useRef, useState } from "react";

/** Width used where the container cannot be measured (no ResizeObserver, e.g. jsdom). */
export const FALLBACK_WIDTH = 600;

/**
 * The container's content width in px, kept current with a ResizeObserver.
 * 0 until first measured in a browser, so a chart is never laid out for a guessed
 * width and then visibly re-laid out.
 */
export function useContainerWidth(fallback = FALLBACK_WIDTH) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => (typeof ResizeObserver === "undefined" ? fallback : 0));

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const first = el.getBoundingClientRect().width;
    if (first > 0) setWidth(Math.round(first));
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      // Whole pixels only: sub-pixel jitter must not re-run a layout.
      if (w > 0) setWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { ref, width };
}

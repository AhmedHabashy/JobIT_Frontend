import type { ReactNode } from "react";
import { useContainerWidth } from "@/features/chat/charts/useContainerWidth";

/**
 * The card every chart sits in: its title as an HTML heading (so it wraps), and
 * the chart's own direction. `rtl` comes from the payload and is independent of
 * the app language. `children` receives the measured content width.
 */
export function ChartFrame({
  rtl,
  title,
  type,
  children,
  fallbackWidth,
}: {
  rtl: boolean;
  title: string;
  type: string;
  children: (width: number) => ReactNode;
  fallbackWidth?: number;
}) {
  const { ref, width } = useContainerWidth(fallbackWidth);
  return (
    <figure
      dir={rtl ? "rtl" : "ltr"}
      lang={rtl ? "ar" : undefined}
      data-chart-type={type}
      className="mb-sm w-full overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest"
    >
      {title ? (
        <figcaption className="px-sm pt-sm text-center font-body-md text-body-md font-bold text-on-surface text-balance break-words">
          {title}
        </figcaption>
      ) : null}
      <div ref={ref} className="w-full p-xs">
        {width > 0 ? children(width) : <div className="h-[240px]" />}
      </div>
    </figure>
  );
}

/** Shown while a chart's code chunk loads. */
export function ChartSpinner() {
  return (
    <div className="h-[240px] w-full flex items-center justify-center" role="status">
      <span className="material-symbols-outlined animate-spin text-on-surface-variant" aria-hidden="true">
        progress_activity
      </span>
    </div>
  );
}

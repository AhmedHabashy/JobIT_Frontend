import { UNAVAILABLE_TEXT } from "@/features/chat/charts/unavailableText";

/**
 * Shown for an `unavailable` spec and for every payload that fails validation, in
 * the chart's language (`rtl`), never the app's. `title` is shown only when it
 * came from a valid spec.
 */
export function UnavailableNote({ rtl, title = "" }: { rtl: boolean; title?: string }) {
  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      lang={rtl ? "ar" : "en"}
      role="note"
      data-chart-type="unavailable"
      className="mb-sm flex items-start gap-xs rounded-lg border border-outline-variant bg-surface-container-low p-sm font-body-sm text-body-sm text-on-surface-variant"
    >
      <span className="material-symbols-outlined text-[18px] leading-5" aria-hidden="true">
        bar_chart_off
      </span>
      <div className="min-w-0">
        {title ? <p className="font-bold text-on-surface break-words">{title}</p> : null}
        <p>{rtl ? UNAVAILABLE_TEXT.ar : UNAVAILABLE_TEXT.en}</p>
      </div>
    </div>
  );
}

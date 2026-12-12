/**
 * The "unavailable" note (contracts/chart-spec-v1/README.md §2.6 and §4). One
 * neutral wording for every failure: an `unavailable` spec, a payload that fails
 * validation, a render error and a chart chunk that fails to load.
 */
export const UNAVAILABLE_TEXT = {
  en: "This chart can't be shown.",
  ar: "لا يمكن عرض هذا الرسم.",
} as const;

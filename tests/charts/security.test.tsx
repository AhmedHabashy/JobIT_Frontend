import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import type { Chart } from "@/types/api";
import { ChartRenderer } from "@/features/chat/charts/ChartRenderer";

/**
 * Chart payloads are agent output and untrusted. Every string must land as a text
 * node: no markup, no element from a payload string, no event handler, no link.
 */
const XSS = `<img src=x onerror=alert(1)>`;
const JS = "javascript:alert(1)";
const H = `${XSS} ${JS}`;

const payloads: [string, unknown][] = [
  [
    "bar",
    {
      chart_type: "bar",
      rtl: false,
      spec: { version: 1, type: "bar", title: H, category_label: XSS, value_label: JS, points: [{ label: H, value: 1 }] },
    },
  ],
  [
    "horizontal_bar",
    {
      rtl: false,
      spec: {
        version: 1,
        type: "horizontal_bar",
        title: H,
        category_label: XSS,
        value_label: JS,
        points: [
          { label: XSS, value: 1 },
          { label: `${JS} ${"very long label ".repeat(6)}`, value: 2 },
        ],
      },
    },
  ],
  [
    "line",
    { rtl: true, spec: { version: 1, type: "line", title: H, category_label: XSS, value_label: JS, points: [{ label: H, value: 3 }] } },
  ],
  ["donut", { rtl: false, spec: { version: 1, type: "donut", title: H, slices: [{ label: H, value: 1 }] } }],
  ["table", { rtl: false, spec: { version: 1, type: "table", title: H, columns: [XSS, JS], rows: [[H, JS]] } }],
  [
    "pathway",
    {
      rtl: false,
      spec: {
        version: 1,
        type: "pathway",
        title: H,
        current: H,
        carried_skills: [XSS],
        destinations: [{ name: JS, relation: H, skills_to_learn: [XSS] }],
        legend: { carried: XSS, learn: JS },
      },
    },
  ],
  [
    "skill_map",
    {
      rtl: true,
      spec: { version: 1, type: "skill_map", title: H, center: H, have: [XSS], missing: [JS], legend: { have: XSS, missing: JS } },
    },
  ],
  ["unavailable", { rtl: false, spec: { version: 1, type: "unavailable", title: H, reason: XSS } }],
];

describe("hostile strings render as literal text", () => {
  it.each(payloads)("%s", async (_type, payload) => {
    const { container } = render(<ChartRenderer chart={payload as Chart} />);
    await waitFor(() => expect(container.querySelector("svg, table, [role=note]")).not.toBeNull());

    expect(container.querySelector("img, script, iframe, object, embed, a, foreignObject")).toBeNull();
    for (const el of container.querySelectorAll("*")) {
      for (const attr of el.getAttributeNames()) {
        expect(attr.toLowerCase().startsWith("on"), `${el.tagName} has ${attr}`).toBe(false);
        expect(["href", "xlink:href", "src", "srcdoc", "action", "formaction"]).not.toContain(attr.toLowerCase());
      }
    }
    // The strings are there, verbatim, as text.
    expect(container.textContent).toContain(XSS);
    expect(container.textContent).toContain(JS);
    // Only the elements the renderers themselves create exist (attribute values
    // such as aria-label may hold the string, escaped, which is inert).
    const allowed = new Set(
      "figure figcaption div p span ul li svg style defs marker g path text tspan title line rect circle table thead tbody tr th td".split(" "),
    );
    for (const el of container.querySelectorAll("*")) expect(allowed, el.tagName).toContain(el.tagName.toLowerCase());
  });
});

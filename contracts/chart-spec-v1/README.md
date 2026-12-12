# Chart spec v1: the contract between the backend and the frontend

Feature 023. Until now the backend drew every chart as a Plotly figure (`plotly_json`) and the
frontend only painted it. From v1 the backend sends **data**, and the frontend draws it
(Observable Plot for bar and line charts, D3 for pie/donut and graphs, an HTML table for tables).

This file and the `fixtures/` folder are **identical in both repos**
(`JobIT_Backend/contracts/chart-spec-v1/` and `JobIT_Frontend/contracts/chart-spec-v1/`).
Change them in both places in the same feature, or not at all. A backend test compares the two
copies when both repos are checked out side by side.

## 1. The chart payload

The SSE `chart` event's `data`, and each element of a stored message's `charts[]`, is:

```json
{
  "chart_type": "bar",
  "rtl": false,
  "spec": { "version": 1, "type": "bar", "title": "...", "...": "..." },
  "plotly_json": "..."
}
```

| Field | Type | Meaning |
|---|---|---|
| `chart_type` | string | Equal to `spec.type`. |
| `rtl` | boolean | The chart's language is Arabic: lay it out right to left. Independent of the app's language. |
| `spec` | ChartSpec | Always present on new charts and on converted stored charts. |
| `plotly_json` | string, optional | **Transition only.** Sent while the old frontend may still be live (backend setting `AGENT__CHART_PLOTLY_COMPAT`, default true). The v1 frontend ignores it. |

A payload with no valid `spec` is shown by the frontend as the "unavailable" note (section 4),
never as an error page and never by falling back to Plotly.

## 2. ChartSpec

Every spec has:

| Field | Type | Rule |
|---|---|---|
| `version` | integer | Always `1`. The frontend rejects any other value. |
| `type` | string | One of the types below. |
| `title` | string | Plain text, at most 200 characters (code points). May be `""`. |

All strings in a spec are **plain text**, on one line (no line breaks or tabs), at most **300
characters (code points)** each except `title` (200): never HTML, never Markdown, never a URL to fetch. The
frontend must render them as text nodes (no `innerHTML`). Labels arrive **display-ready**: the
backend has already translated stored values ("soft_skill" becomes "Soft skills", or the Arabic
form when `rtl`) and has **not** truncated them for display (it only clips at the hard limits,
section 5). Wrapping, truncation with an ellipsis and the
full text on hover are the frontend's job.

Numbers are finite JSON numbers, shown as given (shares are already 0 to 100 when the label
says so). The frontend formats them with at most one decimal, in Arabic digits only if it
chooses to for `rtl`; it never rescales them.

### 2.1 `bar`, `horizontal_bar`, `line`

```json
{
  "version": 1, "type": "horizontal_bar", "title": "Top skills for accountants",
  "category_label": "Skill", "value_label": "Share of postings (%)",
  "points": [{ "label": "Microsoft Excel", "value": 41.2 }, { "label": "IFRS", "value": 18 }]
}
```

| Field | Rule |
|---|---|
| `category_label` | Axis title for the categories (`""` allowed). |
| `value_label` | Axis title for the values (`""` allowed). |
| `points` | 1 to 50 items, in display order. `label` string, `value` finite number. |

`bar` draws vertical bars, `horizontal_bar` horizontal bars (categories down the side, first
point on top), `line` a line with markers over the categories in order. The category/value
naming replaces Plotly's x/y, which meant different things for horizontal bars.

### 2.2 `pie`, `donut`

```json
{ "version": 1, "type": "donut", "title": "Exposure mix",
  "slices": [{ "label": "Gradient 3", "value": 55 }, { "label": "Not exposed", "value": 45 }] }
```

`slices`: 1 to 20 items, `value` finite and >= 0, at least one > 0. The frontend shows each
slice's share of the total, and the label.

### 2.3 `table`

```json
{ "version": 1, "type": "table", "title": "Top employers",
  "columns": ["Company", "Postings"], "rows": [["Some Co", 40], ["Other Co", 31]] }
```

`columns`: 1 to 8 strings. `rows`: 0 to 15 rows (the backend refuses more, feature 022), each
exactly as long as `columns`; a cell is a string, a finite number or `null` (shown empty).

### 2.4 `pathway`

The user's role, an arrow to each destination role, the skills they carry over and the skills
to learn for each destination.

```json
{
  "version": 1, "type": "pathway", "title": "Lower-AI-exposure paths from your background",
  "current": "Accounting intern",
  "carried_skills": ["Communication", "Excel"],
  "destinations": [
    { "name": "Debt collection and receivables", "relation": "less exposed: Gradient 2",
      "skills_to_learn": ["Negotiation", "Credit control"] }
  ],
  "legend": { "carried": "Skills that carry over", "learn": "Skills to learn" }
}
```

| Field | Rule |
|---|---|
| `current` | Non-empty. |
| `carried_skills` | 0 to 4 strings. |
| `destinations` | 1 to 3 items. `name` non-empty; `relation` may be `""`; `skills_to_learn` 0 to 4 strings. The backend keeps at most 4 / 3 / 2 skills per destination when there are 1 / 2 / 3 destinations (density cap); the frontend accepts up to 4 for any count. |
| `legend` | The two legend captions, already in the chart's language. |

Drawing: current role on the start side (left, or right when `rtl`), destinations on the far
side, one arrow from the current role to each destination with `relation` written on it,
carried skills attached to the current role, skills to learn attached to their destination.
Colours: current role navy `#123a5a`, destinations and carried skills green `#2e7d5b`, skills to
learn gold `#c6892b`. The frontend computes all positions; nothing in the spec is a coordinate.

### 2.5 `skill_map`

```json
{
  "version": 1, "type": "skill_map", "title": "Data analyst: your skills and the gap",
  "center": "Data analyst", "have": ["Excel", "SQL"], "missing": ["Power BI", "Python"],
  "legend": { "have": "Skills you have", "missing": "Skills to build" }
}
```

`center` non-empty; `have` and `missing` 0 to 5 strings each, at least one skill in total.
Drawing: the role in the middle, `have` on the start side (green), `missing` on the far side
(gold), a line from each skill to the role. Skill maps carry no counts, on purpose (008).

### 2.6 `unavailable`

```json
{ "version": 1, "type": "unavailable", "title": "Old chart title", "reason": "legacy_unconvertible" }
```

Produced only by the one-time conversion of stored charts, for a stored figure that cannot be
read back. The frontend shows a short note in the chart's language: "This chart can't be shown." /
"لا يمكن عرض هذا الرسم." The same note is used for any payload that fails validation or fails to
draw, so it must not claim the chart is old.

## 3. Who owns what

| Concern | Owner |
|---|---|
| Choosing the chart and its data, caps (points, rows, destinations, skills) | Backend (`create_chart`, the model) |
| Translating stored values into display labels, in the chart's language | Backend |
| Legend captions in the chart's language | Backend |
| Layout, sizes, positions, colours, fonts, wrapping, truncation, tooltips, RTL mirroring | Frontend |
| Rejecting a malformed spec | Both: the backend never emits one; the frontend validates every payload, because it is agent output |

## 4. Errors and legacy

- A payload whose `spec` fails validation renders the same "unavailable" note as section 2.6.
- Stored charts from before v1 are converted once by `scripts/convert_charts_to_spec.py`
  (backend), which adds a `spec` to each stored chart and keeps its `plotly_json`. A figure it
  cannot read gets an `unavailable` spec. After conversion every stored chart has a `spec`.

## 5. Backend normalisation rules (pinned by the fixtures)

- `rtl` is true when the title or either axis label contains Arabic (as before 023).
- Every string in the spec (title, labels, columns, string cells, names, relations, legends) is
  normalised: lone UTF-16 surrogates become U+FFFD, every run of whitespace (including line
  breaks, tabs and U+FEFF) becomes one space, and the ends are trimmed. Then it is clipped: a
  string longer than its limit (300, or 200 for `title`) keeps its first `limit - 1` characters,
  right-trimmed, plus `…`. A long title is clipped, never refused.
- A category label, slice label, column or graph name must be a string or a number (not a
  boolean, list or object); anything else is refused.
- Labels pass through the stored-value translation (`_DISPLAY` in `src/tools/chart.py`) for
  category labels, slice labels, table columns and table cells; nothing is truncated.
- A non-string category label (a year, say) becomes its string form: `2024` becomes `"2024"`.
- Graph name lists are trimmed, blanks dropped, exact duplicates removed keeping the first
  (case differences are kept), then capped. A destination with a blank name is dropped.
- For `bar`/`line` the categories are `data.x` and values `data.y`; for `horizontal_bar` the
  categories are `data.y` and values `data.x`. `category_label`/`value_label` come from the
  matching axis label (`x_label` for bar/line categories, `y_label` for horizontal_bar
  categories). `color` is ignored.

## 6. Fixtures

Each `fixtures/*.json` is `{"input": <create_chart arguments>, "payload": <section 1 payload
without plotly_json>}`. The backend's tests call `create_chart` with `input` and must produce
`payload` exactly (ignoring `plotly_json`); the frontend's tests must validate and render every
`payload`. `unavailable_legacy.json` has `input: null` (it is produced only by the conversion).
`fixtures/invalid/*.json` are bare payloads the frontend must reject (rendering the
"unavailable" note, never throwing).

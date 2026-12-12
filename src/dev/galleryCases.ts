/**
 * DEV ONLY. Chart payloads for the fixture gallery (`/__charts`) and the tests:
 * every contract fixture, plus stress cases the fixtures do not cover. Never
 * imported by production code, so it is not in the production bundle.
 */

export interface GalleryCase {
  name: string;
  payload: unknown;
  /** Should this payload validate? */
  valid: boolean;
}

const validFiles = import.meta.glob<{ payload: unknown }>("/contracts/chart-spec-v1/fixtures/*.json", {
  eager: true,
  import: "default",
});
const invalidFiles = import.meta.glob<unknown>("/contracts/chart-spec-v1/fixtures/invalid/*.json", {
  eager: true,
  import: "default",
});

const baseName = (path: string) => path.slice(path.lastIndexOf("/fixtures/") + "/fixtures/".length);

export const FIXTURE_CASES: GalleryCase[] = [
  ...Object.entries(validFiles).map(([path, f]) => ({ name: baseName(path), payload: f.payload, valid: true })),
  ...Object.entries(invalidFiles).map(([path, payload]) => ({ name: baseName(path), payload, valid: false })),
].sort((a, b) => Number(b.valid) - Number(a.valid) || a.name.localeCompare(b.name));

const LONG = "Senior specialist in international financial reporting and regulatory compliance";
const XSS = `<img src=x onerror=alert(1)>`;
const JS_URL = "javascript:alert(1)";

/** Synthetic stress cases: densest graphs, longest labels, caps, hostile text. */
export const EXTRA_CASES: GalleryCase[] = [
  {
    name: "extra: pathway, 3 destinations, long labels, 2 skills each",
    valid: true,
    payload: {
      chart_type: "pathway",
      rtl: false,
      spec: {
        version: 1,
        type: "pathway",
        title: "Three moves from a long job title, with long relation captions on every arrow",
        current: LONG,
        carried_skills: ["Financial statement analysis and consolidation", "Excel", "Stakeholder communication", "IFRS"],
        destinations: [
          {
            name: "Debt collection and receivables management officer",
            relation: "less exposed to automation: Gradient 2 instead of Gradient 4",
            skills_to_learn: ["Negotiation with overdue corporate clients", "Credit control"],
          },
          { name: "Payroll specialist", relation: "same family", skills_to_learn: ["Payroll software", "Labour law"] },
          {
            name: "Internal audit associate",
            relation: "more senior, similar exposure",
            skills_to_learn: ["Risk-based auditing", "Sampling"],
          },
        ],
        legend: { carried: "Skills that carry over", learn: "Skills to learn" },
      },
    },
  },
  {
    name: "extra: pathway, 3 destinations, Arabic",
    valid: true,
    payload: {
      chart_type: "pathway",
      rtl: true,
      spec: {
        version: 1,
        type: "pathway",
        title: "ثلاثة مسارات أقل تعرضاً للذكاء الاصطناعي",
        current: "محاسب متدرب في شركة تدقيق",
        carried_skills: ["Excel", "التواصل"],
        destinations: [
          { name: "أخصائي تحصيل", relation: "أقل تعرضاً: الدرجة 2", skills_to_learn: ["التفاوض", "Credit control"] },
          { name: "أخصائي رواتب", relation: "", skills_to_learn: ["Payroll software", "قانون العمل"] },
          { name: "مساعد مراجعة داخلية", relation: "أعلى أقدمية", skills_to_learn: ["Sampling", "تقييم المخاطر"] },
        ],
        legend: { carried: "مهارات تنتقل معك", learn: "مهارات تحتاج لتعلمها" },
      },
    },
  },
  {
    name: "extra: skill_map, 5 + 5, long names",
    valid: true,
    payload: {
      chart_type: "skill_map",
      rtl: false,
      spec: {
        version: 1,
        type: "skill_map",
        title: "Business intelligence developer: your skills and the gap",
        center: "Business intelligence and data warehouse developer",
        have: ["Excel", "SQL", "Reporting and dashboard design for executives", "Statistics", "Communication"],
        missing: ["Power BI", "Python", "Data modelling", "Extract, transform and load pipelines", "DAX"],
        legend: { have: "Skills you have", missing: "Skills to build" },
      },
    },
  },
  {
    name: "extra: horizontal_bar, 15 points, Arabic",
    valid: true,
    payload: {
      chart_type: "horizontal_bar",
      rtl: true,
      spec: {
        version: 1,
        type: "horizontal_bar",
        title: "أكثر المهارات طلباً",
        category_label: "المهارة",
        value_label: "نسبة الإعلانات (%)",
        points: Array.from({ length: 15 }, (_, i) => ({
          label: i % 3 === 0 ? `مهارة طويلة الاسم جداً رقم ${i + 1}` : `Skill ${i + 1}`,
          value: 50 - i * 3.17,
        })),
      },
    },
  },
  {
    name: "extra: bar, 12 long categories (slanted labels)",
    valid: true,
    payload: {
      chart_type: "bar",
      rtl: false,
      spec: {
        version: 1,
        type: "bar",
        title: "Postings by field",
        category_label: "Field",
        value_label: "Postings (%)",
        points: Array.from({ length: 12 }, (_, i) => ({ label: `${["Software", "Accounting", "Sales and business development"][i % 3]} ${i + 1}`, value: 3 + ((i * 7) % 11) + 0.25 })),
      },
    },
  },
  {
    name: "extra: bar, 12 long categories (slanted labels), Arabic",
    valid: true,
    payload: {
      chart_type: "bar",
      rtl: true,
      spec: {
        version: 1,
        type: "bar",
        title: "الإعلانات حسب المجال",
        category_label: "المجال",
        value_label: "الإعلانات (%)",
        points: Array.from({ length: 12 }, (_, i) => ({
          label: `${["مهارات التواصل", "المحاسبة والمراجعة", "Communication skills"][i % 3]} ${i + 1}`,
          value: 3 + ((i * 7) % 11) + 0.25,
        })),
      },
    },
  },
  {
    name: "extra: bar, 10 x \"Communication skills\" (slanted labels)",
    valid: true,
    payload: {
      chart_type: "bar",
      rtl: false,
      spec: {
        version: 1,
        type: "bar",
        title: "Slanted first label must not be clipped",
        category_label: "Skill",
        value_label: "Share (%)",
        points: Array.from({ length: 10 }, (_, i) => ({ label: "Communication skills", value: 10 + i })),
      },
    },
  },
  {
    name: "extra: line, Arabic",
    valid: true,
    payload: {
      chart_type: "line",
      rtl: true,
      spec: {
        version: 1,
        type: "line",
        title: "الإعلانات حسب السنة",
        category_label: "السنة",
        value_label: "الإعلانات (%)",
        points: [
          { label: "2023", value: 12 },
          { label: "2024", value: 20.04 },
          { label: "2025", value: 35.55 },
          { label: "2026", value: 32.45 },
        ],
      },
    },
  },
  {
    name: "extra: pie, 10 slices (3 past the palette)",
    valid: true,
    payload: {
      chart_type: "pie",
      rtl: false,
      spec: {
        version: 1,
        type: "pie",
        title: "Ten kinds",
        slices: Array.from({ length: 10 }, (_, i) => ({ label: `Kind ${i + 1}`, value: 10 - i })),
      },
    },
  },
  {
    name: "extra: hostile strings (must render as literal text)",
    valid: true,
    payload: {
      chart_type: "horizontal_bar",
      rtl: false,
      spec: {
        version: 1,
        type: "horizontal_bar",
        title: `${XSS} ${JS_URL}`,
        category_label: XSS,
        value_label: JS_URL,
        points: [
          { label: XSS, value: 1 },
          { label: JS_URL, value: 2 },
        ],
      },
    },
  },
];

export const ALL_CASES: GalleryCase[] = [...FIXTURE_CASES, ...EXTRA_CASES];

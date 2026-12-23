// What a shared job link shows in Messenger, Facebook, Viber and WhatsApp (owner, 23 Dec 2026: a job link sent in
// Messenger had no picture and looked like spam). Plain rules only, so the tests can load this file.
// The picture itself is app/jobs/[id]/opengraph-image.tsx; the words are set in the job page's generateMetadata.

export type JobShareRow = {
  title: string; company_name: string; description: string | null; work_setup: string | null; employment_type?: string | null;
  salary_min?: number | string | null; salary_max?: number | string | null; salary_period?: string | null; vacancies?: number | null;
  psgc_cities?: { name: string } | null; psgc_provinces?: { name: string } | null;
};

const SETUP: Record<string, string> = { onsite: "On-site", remote: "Work from home", hybrid: "Hybrid" };
const TYPE: Record<string, string> = {
  full_time: "Full-time", part_time: "Part-time", contract: "Contract", project: "Project-based", internship: "Internship",
  freelance: "Freelance", commission: "Commission-based",
};
const PER: Record<string, string> = { hour: "hour", day: "day", month: "month", project: "project" };

const flat = (v: string | null | undefined) => String(v ?? "").replace(/\s+/g, " ").trim();
/** Cuts at a word, with "…". */
export function clip(v: string, max: number): string {
  const s = flat(v);
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** "PHP 18,000 – 25,000 / month" (letters, not the peso sign, so every phone and preview font shows it). */
export function payText(min: unknown, max: unknown, period: string | null | undefined): string | null {
  const a = min == null || min === "" ? null : Number(min), b = max == null || max === "" ? null : Number(max);
  const n = (x: number) => x.toLocaleString("en-PH", { maximumFractionDigits: 0 });
  if ((a == null || !Number.isFinite(a)) && (b == null || !Number.isFinite(b))) return null;
  const range = a != null && b != null && a !== b ? `PHP ${n(a)} – ${n(b)}` : `PHP ${n((a ?? b) as number)}`;
  const per = period && PER[period];
  return per ? `${range} / ${per}` : range;
}

export function jobShare(row: JobShareRow) {
  const place = row.work_setup === "remote" ? "Work from home" : [row.psgc_cities?.name, row.psgc_provinces?.name].filter(Boolean).join(", ");
  const pay = payText(row.salary_min, row.salary_max, row.salary_period);
  const setup = row.work_setup ? SETUP[row.work_setup] ?? null : null;
  const type = row.employment_type ? TYPE[row.employment_type] ?? null : null;
  const title = `Hiring: ${clip(row.title, 70)}${place ? ` · ${place}` : ""}`;
  // The first line people read under the title: who, the pay, how, then the job's own words.
  const facts = [clip(row.company_name, 60), pay, type, setup && setup !== place ? setup : null].filter(Boolean).join(" · ");
  const description = clip(`${facts}. ${flat(row.description)}`, 190);
  return { title, description, place, pay, setup, type, company: clip(row.company_name, 60), job: clip(row.title, 90), vacancies: row.vacancies ?? null };
}

"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Field, Input, Select } from "@/components/ui/field";
import { applies, optionText, say, type DetailField } from "@/lib/industries";
import { useT } from "@/lib/i18n/client";

export type DetailValues = Record<string, unknown>;
const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== "");

/** The questions of one industry template. The parent owns the values, so they survive a failed save or a category change. */
export function DetailInputs({ fields, values, onChange, title, hint }: { fields: readonly DetailField[]; values: DetailValues; onChange: (v: DetailValues) => void; title: string; hint?: string }) {
  const { t } = useT();
  const shown = fields.filter((f) => applies(f, values));
  const main = shown.filter((f) => !f.more), more = shown.filter((f) => f.more);
  const [startOpen] = useState(() => more.some((f) => filled(values[f.key])));
  if (!shown.length) return null;
  const one = (f: DetailField) => <One key={f.key} f={f} value={values[f.key]} set={(v) => onChange({ ...values, [f.key]: v })} />;
  return (
    <section className="space-y-3 rounded-2xl border border-brand/20 bg-brand-soft/60 p-4" data-details>
      <div>
        <h2 className="font-bold text-brand-dark">{title}</h2>
        <p className="text-xs text-muted-foreground" aria-live="polite">{hint ?? t("sell.details_count", { n: shown.filter((f) => filled(values[f.key])).length, total: shown.length })}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{main.map(one)}</div>
      {more.length > 0 && (
        <details className="group rounded-xl bg-white/70" open={startOpen || undefined}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
            {t("sell.more_details")} <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="grid gap-3 px-3 pb-3 sm:grid-cols-2">{more.map(one)}</div>
        </details>
      )}
    </section>
  );
}

function One({ f, value, set }: { f: DetailField; value: unknown; set: (v: unknown) => void }) {
  const { t, locale } = useT();
  const label = say(f.label, locale) + (f.required ? " *" : ""), hint = f.hint && say(f.hint, locale);
  if (f.type === "multi") {
    const picked = Array.isArray(value) ? (value as string[]) : [];
    return (
      <fieldset className="space-y-1.5 sm:col-span-2">
        <legend className="text-sm font-semibold text-brand-dark">{label}</legend>
        <div className="flex flex-wrap gap-2">
          {f.options!.map((o) => (
            <label key={o[0]} className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-border bg-white px-3 text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-sky">
              <input type="checkbox" className="sr-only" checked={picked.includes(o[0])} onChange={(e) => set(e.target.checked ? [...picked, o[0]] : picked.filter((x) => x !== o[0]))} />
              {optionText(o, locale)}
            </label>
          ))}
        </div>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </fieldset>
    );
  }
  const v = value == null ? "" : String(value);
  return (
    <Field label={label} hint={hint} className={(f.max ?? 0) >= 600 && f.type === "text" ? "sm:col-span-2" : undefined}>
      {f.type === "select" ? (
        <Select value={v} required={f.required} onChange={(e) => set(e.target.value)} data-field={f.key}>
          <option value="">{t("sell.choose")}</option>
          {f.options!.map((o) => <option key={o[0]} value={o[0]}>{optionText(o, locale)}</option>)}
        </Select>
      ) : f.type === "number" ? (
        <Input type="number" inputMode={f.int ? "numeric" : "decimal"} min={f.min ?? 0} max={f.max} step={f.int ? 1 : "any"} value={v} required={f.required} placeholder={f.unit?.replace(/ (lot|min\.|max\.)$/, "")} onChange={(e) => set(e.target.value)} data-field={f.key} />
      ) : (
        <Input value={v} required={f.required} maxLength={f.max ?? 200} placeholder={f.ph} onChange={(e) => set(e.target.value)} data-field={f.key} />
      )}
    </Field>
  );
}

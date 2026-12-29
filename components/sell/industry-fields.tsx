"use client";

import { useState } from "react";
import { DetailInputs, type DetailValues } from "@/components/sell/detail-inputs";
import { Field, Select } from "@/components/ui/field";
import { CATEGORY_TABS, buildTree, nameOf, type Cat } from "@/lib/categories";
import { SELLER_TYPES } from "@/lib/domain";
import { sellerTypesFor, storeFieldsFor } from "@/lib/industries";
import { useT } from "@/lib/i18n/client";

/** Main category -> the matching kinds of seller -> the facts that industry's customers look for. Used by both store forms. */
export function IndustryFields({ categories, industry, sellerType, details, required }: { categories: Cat[]; industry?: string | null; sellerType?: string | null; details?: DetailValues; required?: boolean }) {
  const { t, locale } = useT();
  const [slug, setSlug] = useState(industry ?? "");
  const [type, setType] = useState(sellerType ?? "");
  const [values, setValues] = useState<DetailValues>(details ?? {});
  const majors = buildTree(categories);
  const fits = slug ? sellerTypesFor(slug) : [];
  const rest = SELLER_TYPES.filter((s) => !fits.includes(s));
  const opt = (s: string) => <option key={s} value={s}>{t(`seller.${s}`)}</option>;
  return (
    <>
      <Field label={t("store.industry")} hint={t("store.industry_hint")}>
        <Select name="industry" required={required} value={slug} onChange={(e) => setSlug(e.target.value)}>
          <option value="" disabled={required}>{t("sell.choose")}</option>
          {CATEGORY_TABS.map((tab) => (
            <optgroup key={tab} label={t(`cat.tab.${tab}`)}>
              {majors.filter((m) => m.tab === tab).map((m) => <option key={m.id} value={m.slug}>{nameOf(m, locale)}</option>)}
            </optgroup>
          ))}
        </Select>
      </Field>
      <Field label={t("store.type")} hint={t("store.type_hint")}>
        <Select name="seller_type" required value={type} onChange={(e) => setType(e.target.value)}>
          <option value="" disabled>{t("sell.choose")}</option>
          {fits.length ? (
            <>
              <optgroup label={t("store.type_fits")}>{fits.map(opt)}</optgroup>
              <optgroup label={t("store.type_other")}>{rest.map(opt)}</optgroup>
            </>
          ) : rest.map(opt)}
        </Select>
      </Field>
      {slug && <DetailInputs fields={storeFieldsFor(slug)} values={values} onChange={setValues} title={t("store.facts_title")} hint={t("store.facts_hint")} />}
      <input type="hidden" name="details" value={JSON.stringify(values)} />
    </>
  );
}

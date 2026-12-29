"use client";

import { useState } from "react";
import { Field, Select } from "@/components/ui/field";
import { CATEGORY_TABS, buildTree, nameOf, type Cat } from "@/lib/categories";
import { useT } from "@/lib/i18n/client";

/** Two short lists instead of one with 700 choices: the main category, then the more exact one. */
export function CategoryPicker({ categories, value, onChange }: { categories: Cat[]; value: string; onChange: (id: string) => void }) {
  const { t, locale } = useT();
  const [tree] = useState(() => buildTree(categories));
  const major = tree.find((m) => m.id === value || m.children.some((c) => c.id === value));
  return (
    <div className="space-y-3 rounded-2xl bg-muted p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("sell.category")}>
          <Select required value={major?.id ?? ""} onChange={(e) => onChange(e.target.value)} data-field="category">
            <option value="" disabled>{t("sell.choose")}</option>
            {CATEGORY_TABS.map((tab) => (
              <optgroup key={tab} label={t(`cat.tab.${tab}`)}>
                {tree.filter((m) => m.tab === tab).map((m) => <option key={m.id} value={m.id}>{nameOf(m, locale)}</option>)}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Field label={t("sell.subcategory")}>
          <Select value={value} disabled={!major} onChange={(e) => onChange(e.target.value)} data-field="subcategory">
            {major ? <option value={major.id}>{t("cat.general_in", { name: nameOf(major, locale) })}</option> : <option value="">—</option>}
            {major?.children.map((c) => <option key={c.id} value={c.id}>{nameOf(c, locale)}</option>)}
          </Select>
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">{t("sell.cat_first")}</p>
    </div>
  );
}

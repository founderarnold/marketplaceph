"use client";

import { startTransition, useActionState } from "react";
import { createStore } from "@/app/actions/sell";
import { IndustryFields } from "@/components/sell/industry-fields";
import { LocationSelect } from "@/components/listing/location-select";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import type { Category, Locations } from "@/lib/data";
import { useT } from "@/lib/i18n/client";

export function StoreSetupForm({ locations, categories, next, industry }: { locations: Locations; categories: Category[]; next?: string; industry?: string }) {
  const { t } = useT();
  const [state, action, pending] = useActionState(createStore, undefined);
  const v = state?.values ?? {};

  // onSubmit, not action={...}: a form action empties every list after a save, even a failed one, so the next save would send blanks.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-xl space-y-4 rounded-3xl border border-border bg-white p-6">
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <h1 className="text-2xl font-extrabold text-brand-dark">{t("store.setup_title")}</h1>
        <p className="text-sm text-muted-foreground">{t("store.setup_sub")}</p>
      </div>
      <Field label={t("store.name")}>
        <Input name="name" required minLength={2} maxLength={80} placeholder={t("store.name_ph")} defaultValue={v.name} />
      </Field>
      {/* Its own state, so nothing typed here is lost when the save fails. */}
      <IndustryFields categories={categories} industry={v.industry ?? industry} sellerType={v.seller_type} required />
      <LocationSelect
        key={`l-${v.region_code ?? ""}-${v.province_code ?? ""}-${v.city_code ?? ""}`}
        locations={locations}
        required
        defaultValue={{ region: v.region_code, province: v.province_code, city: v.city_code }}
        names={{ region: "region_code", province: "province_code", city: "city_code" }}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("store.year_started")} hint={t("store.optional")}>
          <Input name="year_started" type="number" inputMode="numeric" min={1900} max={2100} placeholder="2018" defaultValue={v.year_started} />
        </Field>
        <Field label={t("store.contact_phone")} hint={t("store.contact_phone_hint")}>
          <Input name="contact_phone" type="tel" inputMode="tel" maxLength={20} defaultValue={v.contact_phone} />
        </Field>
      </div>
      <Field label={t("store.tagline")} hint={t("store.optional")}>
        <Input name="tagline" maxLength={160} defaultValue={v.tagline} />
      </Field>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm font-medium text-danger">
          {state.error === "invalid" ? t("store.invalid") : t("common.error")}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {t("store.create")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("store.verify_note")}</p>
    </form>
  );
}

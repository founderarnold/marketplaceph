"use client";

import { Plus, Trash2 } from "lucide-react";
import { stockLabel } from "@/components/listing/badges";
import { CategoryPicker } from "@/components/sell/category-picker";
import { DetailInputs, type DetailValues } from "@/components/sell/detail-inputs";
import { LISTING_CONDITIONS } from "@/lib/categories";
import { applies, fieldsFor, majorOf, say, templateFor, type Part } from "@/lib/industries";
import { useState, useTransition } from "react";
import { createListing, updateListing, type ListingInput } from "@/app/actions/sell";
import { LocationSelect } from "@/components/listing/location-select";
import { ImageUploader } from "@/components/sell/image-uploader";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import type { Category, Locations } from "@/lib/data";
import { STOCK_STATUSES, type PriceType } from "@/lib/domain";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Tier = { min_qty: string; unit_price: string };

/** An existing listing, when the form is used to edit instead of post. */
export type ListingInitial = Omit<ListingInput, "tiers" | "description" | "details"> & { details: DetailValues; id: string; description: string | null; tiers: { min_qty: number; unit_price: number }[] };
/** Values to start a NEW listing with, and photos to copy into the seller's own folder (a property from flameph.org). */
export type ListingDraft = Omit<ListingInitial, "id"> & { photoUrls: string[] };
/** What the store already told us, so the seller doesn't type it again. */
export type StoreHints = { industry: string | null; sellerType: string; details: DetailValues };
const POSTED_BY: Record<string, string> = { property_owner: "owner", rental_business: "owner", real_estate_broker: "broker", real_estate_salesperson: "salesperson", property_developer: "developer", referral_partner: "referral" };
/** Who posts a property, and the broker's name and PRC number the seller saved on their own store page. Never invented. */
function propertyStart(store: StoreHints | undefined, draft: DetailValues | undefined): DetailValues {
  const own = Object.fromEntries(["broker_name", "prc_no"].flatMap((k) => (store?.details[k] ? [[k, store.details[k]]] : [])));
  const mine = POSTED_BY[store?.sellerType ?? ""];
  // A copied Mapiles property is always handled by a licensed broker, so "owner" and "developer" don't fit there.
  const by = draft ? (mine === "broker" || mine === "salesperson" ? mine : "referral") : mine;
  return { ...own, ...(by ? { posted_by: by } : {}), ...draft };
}
const RENT_UNITS: Record<string, string> = { lease: "month", rent_to_own: "month", short_stay: "night" };
const num = (v: string) => (v.trim() === "" ? null : Number(v));

export function ListingForm({
  userId,
  categories,
  locations,
  storeLocation,
  store,
  initial,
  draft,
}: {
  userId: string;
  categories: Category[];
  locations: Locations;
  storeLocation: { region: string | null; province: string | null; city: string | null };
  store?: StoreHints;
  initial?: ListingInitial;
  draft?: ListingDraft;
}) {
  const { t, locale } = useT();
  const from = initial ?? draft;
  const [images, setImages] = useState<string[]>(from?.images ?? []);
  const [priceType, setPriceType] = useState<PriceType>(from?.price_type ?? "fixed");
  const [tiers, setTiers] = useState<Tier[]>(from?.tiers.map((r) => ({ min_qty: String(r.min_qty), unit_price: String(r.unit_price) })) ?? []);
  const [stock, setStock] = useState<string>(from?.stock_status ?? "in_stock");
  const str = (v: number | null | undefined) => (v == null ? undefined : String(v));
  // The category decides what the form asks (lib/industries.ts).
  const slugOf = (id: string) => categories.find((c) => c.id === id)?.slug ?? "";
  const [categoryId, setCategoryId] = useState(from?.category_id ?? categories.find((c) => c.slug === store?.industry)?.id ?? "");
  const slug = slugOf(categoryId);
  const tpl = templateFor(slug), fields = fieldsFor(slug), scope = tpl.scope;
  const hides = (part: Part) => tpl.hide?.includes(part) ?? false;
  const isProperty = (s: string) => templateFor(s).scope === "property";
  const [details, setDetails] = useState<DetailValues>(() => initial?.details ?? (isProperty(slug) ? propertyStart(store, draft?.details) : draft?.details ?? {}));
  const [kind, setKind] = useState<"product" | "service">(from?.kind ?? (scope === "goods" || scope === "vehicle" ? "product" : "service"));
  const [unit, setUnit] = useState(from?.unit ?? tpl.units[0]);
  const [ownUnit, setOwnUnit] = useState(!!from); // chosen by the seller, so a category change leaves it alone

  function pickCategory(id: string) {
    const next = slugOf(id), t2 = templateFor(next);
    setCategoryId(id);
    if (t2 === tpl) return;
    if (!initial) setKind(t2.scope === "goods" || t2.scope === "vehicle" ? "product" : "service");
    if (!ownUnit) setUnit(t2.units[0]);
    if (isProperty(next)) setDetails((d) => ({ ...propertyStart(store, undefined), ...d }));
  }
  function changeDetails(d: DetailValues) {
    if (isProperty(slug) && d.offer !== details.offer && !ownUnit) setUnit(RENT_UNITS[String(d.offer)] ?? "property");
    setDetails(d);
  }

  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // onSubmit (not a form action): a form action resets every field on submit, so a failed post would wipe what the seller typed.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (images.length === 0) return setError(t("sell.need_photo"));
    const fd = new FormData(e.currentTarget);
    const input: ListingInput = {
      kind: scope === "vehicle" ? "product" : scope === "goods" || scope === "service" ? kind : "service",
      title: String(fd.get("title") ?? ""),
      description: String(fd.get("description") ?? ""),
      category_id: categoryId,
      price_type: priceType,
      price_min: priceType === "message" ? null : num(String(fd.get("price_min") ?? "")),
      price_max: priceType === "range" ? num(String(fd.get("price_max") ?? "")) : null,
      unit,
      moq: Number(fd.get("moq") || from?.moq || 1),
      stock_status: stock as ListingInput["stock_status"],
      condition: String(fd.get("condition") ?? from?.condition ?? "new") as ListingInput["condition"],
      quantity_on_hand: stock === "in_stock" && !hides("qty") ? num(String(fd.get("quantity_on_hand") ?? "")) : null,
      region_code: String(fd.get("region") ?? ""),
      province_code: String(fd.get("province") ?? "") || null,
      city_code: String(fd.get("city") ?? ""),
      images,
      details,
      tiers: tiers
        .filter((r) => r.min_qty && r.unit_price)
        .map((r) => ({ min_qty: Number(r.min_qty), unit_price: Number(r.unit_price) })),
    };
    start(async () => {
      const res = initial ? await updateListing(initial.id, input) : await createListing(input); // both redirect to the listing on success
      const labels = res?.fields?.map((k) => fields.find((f) => f.key === k && applies(f, details))).flatMap((f) => (f ? [say(f.label, locale)] : [])).join(", ");
      if (res?.error) setError(res.error === "details" ? t("sell.details_missing", { fields: labels ?? "" }) : res.error === "invalid" ? t("sell.invalid") : res.error === "limit" ? t("sell.limit") : res.error === "plan_limit" ? t("sell.plan_limit") : res.error.includes("cannot be listed") ? res.error : t("common.error"));
    });
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-border bg-white p-5 md:p-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-dark">{initial ? t("sell.edit_title") : t("sell.title")}</h1>
        <p className="text-sm text-muted-foreground">{initial ? t("sell.edit_subtitle") : t("sell.subtitle")}</p>
      </div>

      <CategoryPicker categories={categories} value={categoryId} onChange={pickCategory} />

      <Field label={t("sell.photos")} hint={say(tpl.photos, locale)}>
        <ImageUploader userId={userId} value={images} onChange={setImages} copyFrom={draft?.photoUrls} />
      </Field>

      {(scope === "goods" || scope === "service") && (
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="sr-only">{t("sell.kind")}</legend>
          {(["product", "service"] as const).map((k) => (
            <label key={k} className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-border font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:text-brand-dark">
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {t(`sell.kind.${k}`)}
            </label>
          ))}
        </fieldset>
      )}

      <Field label={scope === "goods" ? t("sell.name") : t(`sell.name.${scope}`)}>
        <Input name="title" required minLength={3} maxLength={120} placeholder={t("sell.example", { example: tpl.example })} defaultValue={from?.title} />
      </Field>

      <DetailInputs key={majorOf(slug)} fields={fields} values={details} onChange={changeDetails} title={t("sell.details")} />

      {!hides("condition") && (
        <Field label={t("cond.label")} hint={t("cond.hint")}>
          <Select name="condition" defaultValue={from?.condition ?? "new"}>
            {LISTING_CONDITIONS.map((c) => <option key={c} value={c}>{t(`cond.${c}`)}</option>)}
          </Select>
        </Field>
      )}

      <div className="space-y-3 rounded-2xl bg-muted p-4">
        <p className="text-sm font-semibold text-brand-dark">{t("sell.price")}</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup">
          {(["fixed", "range", "message"] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={priceType === p}
              onClick={() => setPriceType(p)}
              className={cn(
                "min-h-11 rounded-xl border px-2 text-sm font-semibold",
                priceType === p ? "border-brand bg-white text-brand-dark" : "border-transparent bg-white/60 text-muted-foreground",
              )}
            >
              {t(`sell.price.${p}`)}
            </button>
          ))}
        </div>
        {priceType !== "message" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={priceType === "range" ? t("sell.price_from") : t("sell.price_amount")}>
              <Input name="price_min" type="number" inputMode="decimal" min={0} step="0.01" required placeholder="₱" defaultValue={str(from?.price_min)} />
            </Field>
            {priceType === "range" && (
              <Field label={t("sell.price_to")}>
                <Input name="price_max" type="number" inputMode="decimal" min={0} step="0.01" required placeholder="₱" defaultValue={str(from?.price_max)} />
              </Field>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("sell.per")} hint={t("sell.per_hint")}>
            <Input name="unit" required value={unit} maxLength={20} list="units" autoComplete="off" onChange={(e) => { setUnit(e.target.value); setOwnUnit(true); }} />
            <datalist id="units">{tpl.units.map((u) => <option key={u} value={u} />)}</datalist>
          </Field>
          {!hides("moq") && (
            <Field label={t("listing.moq")} hint={t("sell.moq_hint")}>
              <Input name="moq" type="number" inputMode="numeric" min={1} defaultValue={from?.moq ?? 1} required />
            </Field>
          )}
        </div>
      </div>

      {(!hides("tiers") || tiers.length > 0) && <div className="space-y-2 rounded-2xl bg-muted p-4">
        <p className="text-sm font-semibold text-brand-dark">{t("sell.tiers")}</p>
        <p className="text-xs text-muted-foreground">{t("sell.tiers_hint")}</p>
        {tiers.map((row, i) => (
          <div key={i} className="flex items-end gap-2">
            <Field label={t("sell.tier_qty")} className="flex-1">
              <Input type="number" inputMode="numeric" min={2} value={row.min_qty} onChange={(e) => setTiers(tiers.map((r, j) => (j === i ? { ...r, min_qty: e.target.value } : r)))} />
            </Field>
            <Field label={t("sell.tier_price")} className="flex-1">
              <Input type="number" inputMode="decimal" min={0} step="0.01" value={row.unit_price} onChange={(e) => setTiers(tiers.map((r, j) => (j === i ? { ...r, unit_price: e.target.value } : r)))} />
            </Field>
            <button type="button" aria-label={t("upload.remove")} onClick={() => setTiers(tiers.filter((_, j) => j !== i))} className="grid h-11 w-11 place-items-center rounded-xl text-danger hover:bg-danger-soft">
              <Trash2 size={18} aria-hidden />
            </button>
          </div>
        ))}
        {tiers.length < 5 && (
          <button type="button" onClick={() => setTiers([...tiers, { min_qty: "", unit_price: "" }])} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand">
            <Plus size={16} aria-hidden /> {t("sell.add_tier")}
          </button>
        )}
      </div>}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t(scope === "goods" ? "sell.stock" : "sell.availability")}>
          <Select value={stock} onChange={(e) => setStock(e.target.value)}>
            {STOCK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {stockLabel(t, s, scope)}
              </option>
            ))}
          </Select>
        </Field>
        {stock === "in_stock" && !hides("qty") && (
          <Field label={t("sell.qty")} hint={t("sell.qty_hint")}>
            <Input name="quantity_on_hand" type="number" inputMode="numeric" min={0} defaultValue={str(from?.quantity_on_hand)} />
          </Field>
        )}
      </div>

      <LocationSelect
        locations={locations}
        required
        defaultValue={from ? { region: from.region_code, province: from.province_code ?? null, city: from.city_code } : { region: storeLocation.region, province: storeLocation.province, city: storeLocation.city }}
      />

      <Field label={t("sell.description")} hint={t("store.optional")}>
        <Textarea name="description" maxLength={5000} placeholder={t("sell.description_ph")} defaultValue={from?.description ?? undefined} />
      </Field>

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={pending}>
        {pending ? t("sell.posting") : initial ? t("sell.save_changes") : t("sell.post")}
      </Button>
      {!initial && <p className="text-center text-xs text-muted-foreground">{t("sell.free_note")}</p>}
    </form>
  );
}

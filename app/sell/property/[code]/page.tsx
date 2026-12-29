import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ListingForm } from "@/components/sell/listing-form";
import { StoreSetupForm } from "@/components/sell/store-setup-form";
import { buttonClass } from "@/components/ui/button";
import { getCategories, getLocations } from "@/lib/data";
import { flameProperty } from "@/lib/flame-property";
import { PROPERTY_CODE, listingDraft } from "@/lib/flame-property-draft";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Copy a property to my storefront", robots: { index: false } };

export default function CopyPropertyPage(props: PageProps<"/sell/property/[code]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CopyProperty params={props.params} />
    </Suspense>
  );
}

/** Approved Mapiles partners arrive here from "Copy to my MarketplacePH storefront" on flameph.org. */
async function CopyProperty({ params }: Pick<PageProps<"/sell/property/[code]">, "params">) {
  const { code } = await params;
  if (!PROPERTY_CODE.test(code)) notFound();
  const here = `/sell/property/${code}`;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) redirect(`/login?next=${here}`);

  const [{ t }, res, locations, categories, { data: store }] = await Promise.all([
    getT(), flameProperty(userId, code), getLocations(), getCategories(),
    supabase.from("stores").select("id, industry, seller_type, details").eq("owner_id", userId).limit(1).maybeSingle(),
  ]);

  if (res.status !== "ok") {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-3xl border border-border bg-white p-5 md:p-6" data-property-refused={res.status}>
        <h1 className="text-2xl font-extrabold text-brand-dark">{t("fprop.title")}</h1>
        <p role="alert">{t(`fprop.${res.status}`)}</p>
        {res.status === "not_linked" && <a href={`/auth/flame/start?next=${encodeURIComponent(here)}`} className={buttonClass("primary", "lg", "w-full")}>{t("fbiz.signin_flame")}</a>}
        {res.status === "not_partner" && <a href="https://www.flameph.org/real-estate-for-msmes/referral-partner" className={buttonClass("primary", "lg", "w-full")}>{t("fprop.apply")}</a>}
        <a href="https://www.flameph.org/account/mapiles-properties" className="inline-flex min-h-11 items-center font-semibold text-brand underline">{t("fprop.back")}</a>
      </div>
    );
  }
  if (!store) {
    return (
      <div className="space-y-4">
        <p className="mx-auto max-w-xl rounded-2xl bg-brand-soft p-4 font-semibold text-brand-dark">{t("fprop.store_first")}</p>
        <StoreSetupForm locations={locations} categories={categories} next={here} industry="real-estate-commercial" />
      </div>
    );
  }

  // Already posted here? The text of a copied listing always ends with the property's own link.
  const { data: posted } = await supabase.from("listings").select("id, description").eq("store_id", store.id).neq("status", "removed").ilike("description", `%/properties/${code}%`).limit(20);
  const twice = posted?.find((l) => new RegExp(`/properties/${code}(?!\\d)`).test(l.description ?? ""));
  const { property } = res;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {twice ? (
        <p role="status" className="rounded-2xl bg-accent/15 p-4 font-semibold" data-already-posted>
          {t("fprop.twice")} <Link href={`/listing/${twice.id}`} className="underline">{t("fprop.see_mine")}</Link>
        </p>
      ) : (
        <p className="rounded-2xl bg-brand-soft p-4 font-semibold text-brand-dark">{t("fprop.filled", { code })}</p>
      )}
      <ListingForm
        userId={userId}
        categories={categories}
        locations={locations}
        store={{ industry: store.industry, sellerType: store.seller_type, details: (store.details ?? {}) as Record<string, unknown> }}
        storeLocation={{ region: null, province: null, city: null }}
        draft={{ ...listingDraft(property, categories, locations), photoUrls: property.photoUrls }}
      />
    </div>
  );
}

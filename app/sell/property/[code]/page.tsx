import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ListingForm } from "@/components/sell/listing-form";
import { LicenseToSell, MapilesAuto } from "@/components/sell/mapiles-auto";
import { MapilesAfter } from "@/components/sell/mapiles-done";
import { buttonClass } from "@/components/ui/button";
import { getCategories, getLocations } from "@/lib/data";
import { priceLabel } from "@/lib/format";
import { flameProperty } from "@/lib/flame-property";
import { PROPERTY_CODE, listingDraft } from "@/lib/flame-property-draft";
import { getT } from "@/lib/i18n/server";
import { thumbUrl } from "@/lib/images";
import { copiedListing, myStore } from "@/lib/mapiles-copy";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Add a property to my storefront", robots: { index: false } };

type Props = Pick<PageProps<"/sell/property/[code]">, "params" | "searchParams">;
export default function AddPropertyPage(props: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AddProperty {...props} />
    </Suspense>
  );
}

/**
 * Admins and accredited Mapiles sales members arrive here from "Add to my MarketplacePH storefront" on flameph.org. The
 * property is added by itself; this page then shows it, with the ways to change it. `?form=1`: the filled-in form instead.
 */
async function AddProperty({ params, searchParams }: Props) {
  const [{ code }, { form, added }] = await Promise.all([params, searchParams]);
  if (!PROPERTY_CODE.test(code)) notFound();
  const here = `/sell/property/${code}`;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) redirect(`/login?next=${here}`);

  const [{ t }, store] = await Promise.all([getT(), myStore(supabase, userId)]);
  const mine = store && await copiedListing(supabase, store.id, code);
  if (store && mine) {
    const details = (mine.details ?? {}) as Record<string, unknown>;
    const photo = [...mine.listing_images].sort((a, b) => a.position - b.position)[0]?.path;
    return (
      <div className="mx-auto max-w-2xl space-y-4" data-mapiles-added={mine.id}>
        <section className="space-y-4 rounded-3xl border-2 border-success/40 bg-white p-4 md:p-5">
          <h1 className="text-2xl font-extrabold text-brand-dark" role="status">{t(mine.status === "hidden" ? "fprop.is_hidden" : added ? "fprop.added" : "fprop.already")}</h1>
          <div className="flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photo && <img src={thumbUrl(photo)} alt="" width={112} height={84} className="h-21 w-28 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0"><p className="font-bold [overflow-wrap:anywhere]">{mine.title}</p><p className="font-extrabold text-brand-dark">{priceLabel(mine, t)}</p></div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link href={`/listing/${mine.id}`} className={buttonClass("primary", "lg", "w-full")}>{t("fprop.see_listing")}</Link>
            <Link href={`/store/${store.slug}`} className={buttonClass("outline", "lg", "w-full")}>{t("fprop.see_store")}</Link>
            <Link href={`/sell/edit/${mine.id}`} className={buttonClass("outline", "lg", "w-full")}>{t("fprop.change_listing")}</Link>
            <a href="https://www.flameph.org/account/mapiles-properties#live" className={buttonClass("outline", "lg", "w-full")}>{t("fprop.add_another")}</a>
          </div>
          <p className="text-sm text-muted-foreground">{t("fprop.own_copy")} <Link href="/my/listings" className="inline-flex min-h-11 items-center font-semibold text-brand underline">{t("fprop.hide_it")}</Link></p>
        </section>
        {details.offer === "presale" && !details.lts_no && <LicenseToSell listingId={mine.id} />}
        <MapilesAfter supabase={supabase} userId={userId} store={store} t={t} />
      </div>
    );
  }
  if (!form || !store) return <MapilesAuto code={code} />;

  const [res, locations, categories] = await Promise.all([flameProperty(userId, code), getLocations(), getCategories()]);
  if (res.status !== "ok") return <MapilesAuto code={code} />;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <p className="rounded-2xl bg-brand-soft p-4 font-semibold text-brand-dark">{t("fprop.filled", { code })}</p>
      <ListingForm
        userId={userId}
        categories={categories}
        locations={locations}
        store={{ industry: store.industry, sellerType: store.seller_type, details: store.details }}
        storeLocation={{ region: null, province: null, city: null }}
        draft={listingDraft(res.property, categories, locations, res.seller)}
      />
    </div>
  );
}

import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SetupChecklist } from "@/components/business/setup-checklist";
import { MyListingRow, type MyListing } from "@/components/sell/my-listing-row";
import { buttonClass } from "@/components/ui/button";
import { scopeOf } from "@/lib/industries";
import { MapilesGuide } from "@/components/sell/mapiles-guide";
import { MapilesGrid, MapilesOn, showsOn } from "@/components/store/mapiles-properties";
import { getT } from "@/lib/i18n/server";
import { myStore } from "@/lib/mapiles-copy";
import { loadMapilesList } from "@/lib/mapiles-list";
import { readMapilesAsk } from "@/lib/mapiles-list-data";
import { createClient } from "@/lib/supabase/server";
import { ToolGuide } from "@/components/sell/tool-guide";

export const metadata: Metadata = { title: "My listings" };

async function MyListingsPageContent() {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string;

  const [store, answer] = await Promise.all([myStore(supabase, userId), loadMapilesList(userId, readMapilesAsk({}, 8))]);
  // Admins and accredited Mapiles sellers: their properties and the next step, also before they have a store.
  const seller = answer.why === "off" || !!answer.list;
  if (!store) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {seller && <MapilesGuide store={null} answer={answer} from="/my/listings" t={t} />}
        <div className="mx-auto max-w-md space-y-3 rounded-3xl bg-muted p-8 text-center">
          <p>{t("my.no_store")}</p>
          <Link href="/sell/new" className={buttonClass(seller ? "outline" : "accent", "lg")}>
            {t("nav.post_free")}
          </Link>
        </div>
      </div>
    );
  }
  const realEstate = scopeOf(store.industry) === "property", list = showsOn(answer.list, realEstate) ? answer.list : null;

  const { data } = await supabase
    .from("listings")
    .select("id, title, price_type, price_min, price_max, unit, stock_status, quantity_on_hand, status, view_count, commission_pct, categories(slug), listing_images(path, position)")
    .eq("store_id", store.id)
    .order("created_at", { ascending: false });

  const { data: usage } = await supabase.rpc("listing_usage");
  const used = usage?.[0]?.used ?? 0;
  const cap = usage?.[0]?.listing_limit ?? null;

  const rows: MyListing[] = (data ?? []).map((l) => ({
    ...l,
    scope: scopeOf(l.categories?.slug),
    image: [...l.listing_images].sort((a, b) => a.position - b.position)[0]?.path ?? null,
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">{t("my.title")}</h1>
          <Link href={`/store/${store.slug}`} className="text-sm font-semibold text-brand hover:underline">
            {t("my.view_store")}: {store.name}
          </Link>
        </div>
        <Link href="/sell/new" className={buttonClass("accent")}>
          {t("nav.post_free")}
        </Link>
      </div>
      {(realEstate || seller) && <MapilesGuide store={store} answer={list ? answer : { ...answer, list: null }} from="/my/listings" t={t} />}
      {list && (
        <section aria-labelledby="mine-mapiles" className="space-y-3" data-my-mapiles={list.total}>
          <h2 id="mine-mapiles" className="text-lg font-bold text-brand-dark">{t("mapiles.mine", { n: list.total.toLocaleString("en-PH") })}</h2>
          <p className="text-sm">{t("mapiles.mine_text")}</p>
          <MapilesGrid items={list.items} edit={t("mapiles.make_own")} />
          <Link href={`/store/${store.slug}/properties`} className={buttonClass("primary", "md", "min-h-12 h-auto w-full py-2 text-center sm:w-auto")}>{t("mapiles.see_all", { n: list.total.toLocaleString("en-PH") })}</Link>
          <MapilesOn t={t} />
        </section>
      )}
      <ToolGuide toolKey="my_store" t={t} open={rows.length === 0 && !list} />
      <SetupChecklist supabase={supabase} storeId={store.id} stocked={!!list} t={t} />
      <p className="rounded-xl bg-brand-soft p-3 text-sm text-brand-dark">
        {cap ? t("plan.usage_listings", { used, limit: cap }) : t("plan.usage_listings_unlimited", { used })}
        {cap && used >= cap - 2 && (
          <>
            {" "}
            <Link href="/business/plan" className="font-semibold underline">{t("plan.upgrade")}</Link>
          </>
        )}
        {" · "}
        <Link href="/my/store" className="font-semibold underline">{t("store.edit_link")}</Link>
      </p>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-muted p-8 text-center text-muted-foreground">{t(list ? "mapiles.mine_empty" : "my.empty")}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((l) => (
            <MyListingRow key={l.id} l={l} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default function MyListingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyListingsPageContent />
    </Suspense>
  );
}

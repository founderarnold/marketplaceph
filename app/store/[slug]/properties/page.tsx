import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapilesGrid, MapilesNote } from "@/components/store/mapiles-properties";
import { buttonClass } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";
import { scopeOf } from "@/lib/industries";
import { loadMapilesList } from "@/lib/mapiles-list";
import { mapilesHref, readMapilesAsk } from "@/lib/mapiles-list-data";
import { createClient } from "@/lib/supabase/server";

// The same properties are on flameph.org, which is the page search engines should show.
export const metadata: Metadata = { title: "Properties from Mapiles Realty", robots: { index: false, follow: false } };

export default function StorePropertiesPage(props: PageProps<"/store/[slug]/properties">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
      <StoreProperties params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

/** Every Mapiles property of a partner's storefront: search, filters and pages. */
async function StoreProperties({ params, searchParams }: PageProps<"/store/[slug]/properties">) {
  const [{ slug }, sp, { t }, supabase] = await Promise.all([params, searchParams, getT(), createClient()]);
  const { data: store } = await supabase.from("stores").select("slug, name, owner_id, industry").eq("slug", slug).maybeSingle();
  if (!store) notFound();
  const ask = readMapilesAsk(sp), [answer, { data: claims }] = await Promise.all([loadMapilesList(store.owner_id, ask), supabase.auth.getClaims()]);
  const list = answer.list && (scopeOf(store.industry) === "property" || answer.list.chosen) ? answer.list : null, owner = claims?.claims?.sub === store.owner_id;
  const back = <Link href={`/store/${store.slug}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">← {store.name}</Link>;
  if (!list) return <div className="space-y-3">{back}<p role="status" className="rounded-2xl bg-muted p-6 text-center">{t("mapiles.none_now")}</p></div>;
  const field = "mt-1 h-12 w-full rounded-xl border border-border bg-white px-3 text-base";
  const turn = (to: number, text: string) => (to >= 1 && to <= list.pages ? <Link href={mapilesHref(store.slug, ask, to)} className={buttonClass("outline", "md", "h-12")}>{text}</Link> : <span />);
  return (
    <div className="space-y-5">
      <div>{back}<h1 className="text-2xl font-extrabold text-brand-dark">{t("mapiles.title")}</h1></div>
      <form action={`/store/${store.slug}/properties`} className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-white p-4 lg:grid-cols-5 lg:items-end" aria-label={t("mapiles.narrow")}>
        <label className="col-span-2 text-sm font-semibold">{t("mapiles.search")}<input name="q" type="search" maxLength={80} defaultValue={ask.q} className={field} /></label>
        <label className="text-sm font-semibold">{t("mapiles.offer")}<select name="offer" defaultValue={ask.offer} className={field}><option value="">{t("mapiles.any")}</option><option value="sale">{t("mapiles.sale")}</option><option value="lease">{t("mapiles.lease")}</option></select></label>
        <label className="text-sm font-semibold">{t("mapiles.kind")}<select name="type" defaultValue={ask.type} className={field}><option value="">{t("mapiles.any")}</option>{list.types.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="col-span-2 text-sm font-semibold lg:col-span-1">{t("mapiles.province")}<select name="province" defaultValue={ask.province} className={field}><option value="">{t("mapiles.any")}</option>{list.provinces.map((x) => <option key={x}>{x}</option>)}</select></label>
        <button className={buttonClass("primary", "md", "col-span-2 h-12 lg:col-span-1")}>{t("mapiles.show")}</button>
      </form>
      <p className="font-semibold" role="status">{t("mapiles.count", { n: list.found.toLocaleString("en-PH"), page: list.page, pages: list.pages })}</p>
      {list.items.length ? <MapilesGrid items={list.items} edit={owner ? t("mapiles.make_own") : undefined} /> : <p className="rounded-2xl bg-muted p-6 text-center">{t("mapiles.no_match")}</p>}
      {list.pages > 1 && <nav aria-label={t("mapiles.pages")} className="flex items-center justify-between gap-3">{turn(list.page - 1, t("mapiles.prev"))}<span className="text-sm font-semibold">{list.page} / {list.pages}</span>{turn(list.page + 1, t("mapiles.next"))}</nav>}
      <MapilesNote note={list.note} t={t} />
    </div>
  );
}

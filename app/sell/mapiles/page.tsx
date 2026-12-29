import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { MapilesAuto } from "@/components/sell/mapiles-auto";
import { MapilesAfter } from "@/components/sell/mapiles-done";
import { MapilesGuide } from "@/components/sell/mapiles-guide";
import { buttonClass } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";
import { myStore } from "@/lib/mapiles-copy";
import { loadMapilesList } from "@/lib/mapiles-list";
import { readMapilesAsk } from "@/lib/mapiles-list-data";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mapiles properties on my storefront", robots: { index: false } };

type Props = Pick<PageProps<"/sell/mapiles">, "searchParams">;
export default function MapilesStorePage(props: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MapilesStore {...props} />
    </Suspense>
  );
}

/** Opened by "Show them on my storefront" on flameph.org: the store is made or completed by itself, then this shows it. */
async function MapilesStore({ searchParams }: Props) {
  const { ready } = await searchParams;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) redirect("/login?next=/sell/mapiles");
  const store = ready ? await myStore(supabase, userId) : null;
  if (!store) return <MapilesAuto />;
  const [{ t }, answer] = await Promise.all([getT(), loadMapilesList(userId, readMapilesAsk({}, 8))]), { list } = answer;
  return (
    <div className="mx-auto max-w-2xl space-y-4" data-mapiles-ready={list?.total ?? 0}>
      <section className="space-y-4 rounded-3xl border-2 border-success/40 bg-white p-4 md:p-5">
        <h1 className="text-2xl font-extrabold text-brand-dark" role="status">{t("fprop.ready")}</h1>
        <p>{list ? t("fprop.ready_text", { n: list.total.toLocaleString("en-PH") }) : t(answer.down ? "mguide.down" : "fprop.ready_off")}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href={`/store/${store.slug}`} className={buttonClass("primary", "lg", "w-full")}>{t("fprop.see_store")}</Link>
          <a href="https://www.flameph.org/account/mapiles-properties#mine" className={buttonClass("outline", "lg", "w-full")}>{t("fprop.add_own")}</a>
        </div>
      </section>
      {!answer.down && <MapilesGuide store={store} answer={answer} from="/sell/mapiles" t={t} />}
      <MapilesAfter supabase={supabase} userId={userId} store={store} stocked={!!list} t={t} />
    </div>
  );
}

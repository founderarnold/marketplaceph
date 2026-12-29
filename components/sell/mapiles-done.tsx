import { Check, Lightbulb, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { SetupChecklist } from "@/components/business/setup-checklist";
import { ShowMyNumber } from "@/components/sell/mapiles-auto";
import { buttonClass } from "@/components/ui/button";
import { flameSeller } from "@/lib/flame-property";
import type { TFunction } from "@/lib/i18n/shared";
import type { myStore } from "@/lib/mapiles-copy";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Store = NonNullable<Awaited<ReturnType<typeof myStore>>>;

async function NumberOffer({ userId, t }: { userId: string; t: TFunction }) {
  const from = await flameSeller(userId);
  if (from.status === "ok" && from.seller.mobile) return <ShowMyNumber phone={from.seller.mobile} />;
  return (
    <section id="number" className="scroll-mt-24 space-y-3 rounded-3xl border border-border bg-white p-4">
      <h2 className="font-bold text-brand-dark">{t("fprop.number_title")}</h2>
      <Link href="/my/store" className={buttonClass("outline", "md", "min-h-12 w-full sm:w-auto")}>{t("mguide.number_type")}</Link>
    </section>
  );
}

const Tips = ({ title, icon: Icon, items }: { title: string; icon: typeof Lightbulb; items: string[] }) => (
  <section className="rounded-3xl border border-border bg-white p-4" data-tips>
    <h2 className="flex items-center gap-2 font-bold text-brand-dark"><Icon size={20} className="shrink-0 text-accent-strong" aria-hidden /> {title}</h2>
    <ul className="mt-3 space-y-2">{items.map((x) => <li key={x} className="flex gap-2 text-sm"><Check size={18} className="mt-0.5 shrink-0 text-success" aria-hidden /> <span>{x}</span></li>)}</ul>
  </section>
);

/** Under a finished copy: what was filled in, how to change it, and reminders for a clear and trusted store. */
export function MapilesAfter({ supabase, userId, store, stocked, t }: { supabase: Supabase; userId: string; store: Store; stocked?: boolean; t: TFunction }) {
  const d = store.details, said = [[t("fprop.f_store"), store.name], [t("fprop.f_broker"), d.broker_name], [t("fprop.f_prc"), d.prc_no], [t("fprop.f_company"), d.company]].filter((r): r is [string, string] => typeof r[1] === "string" && !!r[1]);
  return (
    <>
      <section className="space-y-3 rounded-3xl border border-border bg-white p-4" data-filled-in>
        <h2 className="font-bold text-brand-dark">{t("fprop.filled_title")}</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">{said.map(([k, v]) => <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold [overflow-wrap:anywhere]">{v}</dd></div>)}</dl>
        <Link href="/my/store" className={buttonClass("outline", "md", "min-h-12 w-full sm:w-auto")}>{t("fprop.change_store")}</Link>
      </section>
      {!store.contact_phone && <Suspense><NumberOffer userId={userId} t={t} /></Suspense>}
      <Tips title={t("fprop.clear_title")} icon={Lightbulb} items={[1, 2, 3, 4, 5].map((n) => t(`fprop.clear_${n}`))} />
      <Tips title={t("fprop.trust_title")} icon={ShieldCheck} items={[1, 2, 3, 4].map((n) => t(`fprop.trust_${n}`))} />
      <SetupChecklist supabase={supabase} storeId={store.id} stocked={stocked} t={t} />
    </>
  );
}

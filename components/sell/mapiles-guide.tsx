import { CheckCircle2, Circle } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { MAJOR } from "@/lib/flame-property-draft";
import type { TFunction } from "@/lib/i18n/shared";
import type { myStore } from "@/lib/mapiles-copy";
import type { MapilesAnswer } from "@/lib/mapiles-list";

type Store = Awaited<ReturnType<typeof myStore>>;
const FLAME = "https://www.flameph.org";

/**
 * Step by step: from a FLAME PH account to a store full of Mapiles properties. Every step checks itself, and only the next
 * one has a button, so nobody has to guess what to press.
 */
export function MapilesGuide({ store, answer, from, t }: { store: Store; answer: MapilesAnswer; from: string; t: TFunction }) {
  const { list, why, down } = answer;
  if (down) return <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm font-medium" data-guide="down">{t("mguide.down")}</p>;
  const linked = why !== "not_linked", seller = linked && why !== "not_seller", d = store?.details ?? {};
  // A store that sells something else keeps its own details; the broker is named under the properties there.
  const steps = [
    { key: "account", done: linked, href: `/auth/flame/start?next=${encodeURIComponent(from)}` },
    { key: "approved", done: seller, href: `${FLAME}/real-estate-for-msmes/referral-partner` },
    { key: "store", done: seller && !!store && (store.industry !== MAJOR || (!!d.broker_name && !!d.prc_no)), href: "/sell/mapiles" },
    { key: "shown", done: !!store && !!list?.total, href: "/sell/mapiles" },
    { key: "number", done: !!store?.contact_phone, href: store ? "/sell/mapiles?ready=1#number" : "/sell/mapiles" },
  ];
  const next = steps.findIndex((s) => !s.done), n = (list?.total ?? 0).toLocaleString("en-PH");
  if (next < 0) return null;
  return (
    <section id="guide" aria-labelledby="guide-h" className="scroll-mt-24 space-y-3 rounded-3xl border-2 border-brand/30 bg-white p-4 md:p-5" data-guide={steps[next].key}>
      <h2 id="guide-h" className="text-lg font-extrabold text-brand-dark">{t("mguide.title")}</h2>
      <p className="text-sm">{t("mguide.intro")}</p>
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.key} aria-current={i === next ? "step" : undefined} className={`flex gap-3 rounded-2xl p-3 ${i === next ? "bg-brand-soft" : "bg-muted"}`}>
            {s.done ? <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <Circle size={22} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-bold text-brand-dark">{i + 1}. {t(`mguide.${s.key}`)}<span className="sr-only"> {t(s.done ? "setup.done" : "setup.todo")}</span></p>
              {(i === next || s.key === "shown") && <p className="text-sm">{t(`mguide.${s.key}_${s.done ? "done" : "text"}`, { n })}</p>}
              {i === next && <a href={s.href} className={buttonClass("primary", "md", "mt-2 min-h-12 h-auto w-full py-2 text-center sm:w-auto")}>{t(`mguide.${s.key}_go`)}</a>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

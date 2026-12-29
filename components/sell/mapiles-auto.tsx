"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { addMapilesProperty, hideMapiles, prepareMapilesStore, saveLicenseToSell, showMyNumber, type AddResult } from "@/app/actions/mapiles-copy";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useT } from "@/lib/i18n/client";

const FLAME = "https://www.flameph.org";
/** Reasons that only flameph.org can solve: trying again or typing it in here doesn't help. */
const THERE = ["not_linked", "not_partner", "not_found", "sso_off"];

/** Starts by itself when the page opens: sets up the store, adds the property (with a code), then shows the finished page. */
export function MapilesAuto({ code }: { code?: string }) {
  const { t } = useT();
  const router = useRouter(), began = useRef(false), here = code ? `/sell/property/${code}` : "/sell/mapiles";
  const [no, setNo] = useState<Extract<AddResult, { ok: false }> | null>(null);
  const run = useCallback(async () => {
    setNo(null);
    const r = await (code ? addMapilesProperty(code) : prepareMapilesStore()).catch((): AddResult => ({ ok: false, why: "failed" }));
    if (r.ok) router.replace(`${here}?${code ? "added" : "ready"}=1`);
    else setNo(r);
  }, [code, here, router]);
  useEffect(() => {
    if (began.current) return;
    began.current = true;
    void run();
  }, [run]);

  if (!no) {
    return (
      <div role="status" className="mx-auto max-w-2xl space-y-3 rounded-3xl border border-border bg-white p-6 text-center" data-mapiles-auto="working">
        <LoaderCircle size={40} className="mx-auto animate-spin text-brand" aria-hidden />
        <h1 className="text-2xl font-extrabold text-brand-dark">{t(code ? "fprop.adding" : "fprop.preparing")}</h1>
        <p>{t("fprop.adding_text")}</p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-3xl border border-border bg-white p-5 md:p-6" data-mapiles-auto={no.why}>
      <h1 className="text-2xl font-extrabold text-brand-dark">{t("fprop.title")}</h1>
      <p role="alert">{t(`fprop.${no.why}`)}{no.said && <> {no.said}</>}</p>
      {no.why === "not_linked" && <a href={`/auth/flame/start?next=${encodeURIComponent(here)}`} className={buttonClass("primary", "lg", "w-full")}>{t("fbiz.signin_flame")}</a>}
      {no.why === "not_partner" && <a href={`${FLAME}/real-estate-for-msmes/referral-partner`} className={buttonClass("primary", "lg", "w-full")}>{t("fprop.apply")}</a>}
      {!THERE.includes(no.why) && <Button type="button" size="lg" className="w-full" onClick={() => void run()}>{t("fprop.again")}</Button>}
      {code && ["incomplete", "blocked", "failed"].includes(no.why) && <a href={`${here}?form=1`} className={buttonClass("outline", "lg", "w-full")}>{t("fprop.open_form")}</a>}
      <a href={`${FLAME}/account/mapiles-properties`} className="inline-flex min-h-11 items-center font-semibold text-brand underline">{t("fprop.back")}</a>
    </div>
  );
}

/** "Take them off", on the seller's own pages. Putting them back is the same one button as the first time. */
export function TakeMapilesOff() {
  const { t } = useT();
  const router = useRouter(), [failed, setFailed] = useState(false), [pending, start] = useTransition();
  return (
    <>
      <Button type="button" variant="outline" className="h-auto min-h-12 w-full py-2 sm:w-auto" disabled={pending} onClick={() => start(async () => { const { ok } = await hideMapiles().catch(() => ({ ok: false })); setFailed(!ok); if (ok) router.refresh(); })}>{t("mapiles.owner_change")}</Button>
      {failed && <p role="alert" className="text-sm font-medium text-danger">{t("common.error")}</p>}
    </>
  );
}

/** One tap instead of typing the number: only the member decides that it shows. */
export function ShowMyNumber({ phone }: { phone: string }) {
  const { t } = useT();
  const [state, setState] = useState<"" | "done" | "failed">(""), [pending, start] = useTransition();
  if (state === "done") return <p role="status" className="rounded-2xl bg-success-soft p-4 font-semibold text-success">{t("fprop.number_done")}</p>;
  return (
    <section id="number" className="scroll-mt-24 space-y-3 rounded-3xl border border-border bg-white p-4" data-show-number>
      <h2 className="font-bold text-brand-dark">{t("fprop.number_title")}</h2>
      <p className="text-sm">{t("fprop.number_text")}</p>
      <Button type="button" variant="outline" className="h-auto min-h-12 w-full py-2 sm:w-auto" disabled={pending} onClick={() => start(async () => setState((await showMyNumber(phone).catch(() => ({ ok: false }))).ok ? "done" : "failed"))}>{t("fprop.number_button", { phone })}</Button>
      {state === "failed" && <p role="alert" className="text-sm font-medium text-danger">{t("common.error")}</p>}
    </section>
  );
}

/** Pre-selling only: the one number flameph.org doesn't have. */
export function LicenseToSell({ listingId }: { listingId: string }) {
  const { t } = useT();
  const [no, setNo] = useState(""), [state, setState] = useState<"" | "done" | "failed">(""), [pending, start] = useTransition();
  if (state === "done") return <p role="status" className="rounded-2xl bg-success-soft p-4 font-semibold text-success">{t("fprop.lts_done")}</p>;
  return (
    <form className="space-y-3 rounded-3xl border-2 border-accent bg-accent-soft p-4" data-license-to-sell
      onSubmit={(e) => { e.preventDefault(); start(async () => setState((await saveLicenseToSell(listingId, no).catch(() => ({ ok: false }))).ok ? "done" : "failed")); }}>
      <h2 className="font-bold text-brand-dark">{t("fprop.lts_title")}</h2>
      <p className="text-sm">{t("fprop.lts_text")}</p>
      <Field label={t("fprop.lts_label")}><Input value={no} onChange={(e) => setNo(e.target.value)} required maxLength={60} autoComplete="off" /></Field>
      <Button type="submit" disabled={pending} className="min-h-12 w-full sm:w-auto">{t("common.save")}</Button>
      {state === "failed" && <p role="alert" className="text-sm font-medium text-danger">{t("fprop.lts_failed")}</p>}
    </form>
  );
}

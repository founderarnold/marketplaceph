import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StoreProfileForm } from "@/components/sell/store-profile-form";
import { buttonClass } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";
import { getCategories } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { ToolGuide } from "@/components/sell/tool-guide";

export const metadata: Metadata = { title: "Edit store" };

async function EditStorePageContent() {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) redirect("/login?next=/my/store");

  const [categories, { data: store }] = await Promise.all([getCategories(), supabase
    .from("stores")
    .select("slug, name, tagline, description, contact_phone, contact_email, facebook_url, website_url, logo_url, address_note, industry, seller_type, details")
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle()]);
  if (!store) {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-3xl bg-muted p-8 text-center">
        <p>{t("my.no_store")}</p>
        <Link href="/sell/new" className={buttonClass("accent", "lg")}>{t("nav.post_free")}</Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <Link href={`/store/${store.slug}`} className="text-sm font-semibold text-brand hover:underline">{t("my.view_store")}</Link>
      <ToolGuide toolKey="store_profile" t={t} />
      <StoreProfileForm userId={userId} store={store} categories={categories} industry={{ industry: store.industry, seller_type: store.seller_type, details: (store.details ?? {}) as Record<string, unknown> }} />
    </div>
  );
}

export default function EditStorePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditStorePageContent />
    </Suspense>
  );
}

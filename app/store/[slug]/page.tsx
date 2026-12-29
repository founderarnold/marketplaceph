import { Calendar, FileText, MapPin, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { SignInButton } from "@/components/auth/auth-modal";
import { FriendButton } from "@/components/social/friend-button";
import { loadProfileLinks, ProfileLinks } from "@/components/social/profile-links";
import { ApprovedBadges, FriendStats, TxStats } from "@/components/social/social-ui";
import { loadFriendInfo, loadTxCounts, loadUserBadges } from "@/lib/social-data";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { startConversation } from "@/app/actions/engage";
import { buttonClass } from "@/components/ui/button";
import { SellerTypeBadge, VerificationBadge } from "@/components/listing/badges";
import { FavoriteButton, ReportButton, ShareButton } from "@/components/listing/engage-buttons";
import { ListingGrid } from "@/components/listing/listing-card";
import { EarnedBadges, FlagBanner, ReviewList, StoreTrustCard } from "@/components/trust/trust-ui";
import { FlameBadgeChip } from "@/components/trust/flame-badge";
import { loadReviews, loadStoreTrust } from "@/lib/trust";
import { LISTING_CARD_SELECT, type ListingCardData } from "@/lib/domain";
import { yearsInBusinessBadge } from "@/lib/format";
import { FEATURE_MIN_RANK } from "@/lib/plans";
import { FactList } from "@/components/listing/fact-list";
import { nameOf } from "@/lib/categories";
import { getCategories } from "@/lib/data";
import { facts, majorOf, scopeOf, storeFieldsFor } from "@/lib/industries";
import { getT } from "@/lib/i18n/server";
import { imageUrl } from "@/lib/images";
import { createClient, createPublicClient } from "@/lib/supabase/server";
import { MapilesGuide } from "@/components/sell/mapiles-guide";
import { MapilesShelf, showsOn } from "@/components/store/mapiles-properties";
import { myStore } from "@/lib/mapiles-copy";
import { loadMapilesList } from "@/lib/mapiles-list";
import { readMapilesAsk } from "@/lib/mapiles-list-data";
import { codeIn } from "@/lib/property-cards";
import { FlameAdSlot } from "@/components/ads/flame-ad-slot";

async function getStoreMeta(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`store-${slug}`);
  const { data } = await createPublicClient().from("stores").select("name, tagline, description, logo_url").eq("slug", slug).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: PageProps<"/store/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const s = await getStoreMeta(slug);
  if (!s) return { title: "Store not found" };
  const description = s.tagline ?? s.description?.slice(0, 160) ?? "Shop on MarketplacePH";
  const image = s.logo_url ? imageUrl(s.logo_url, "store-assets") : "/brand/logo-wordmark.webp";
  return {
    title: s.name,
    description,
    openGraph: { title: s.name, description, images: [{ url: image }] },
    twitter: { card: "summary", title: s.name, description, images: [image] },
  };
}

export default function StorePage(props: PageProps<"/store/[slug]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
      <Storefront params={props.params} />
    </Suspense>
  );
}

async function Storefront({ params }: Pick<PageProps<"/store/[slug]">, "params">) {
  const { slug } = await params;
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data: store } = await supabase
    .from("stores")
    .select(
      `id, owner_id, slug, name, tagline, description, logo_url, seller_type, verification_level, year_started, created_at,
       contact_phone, facebook_url, website_url, address_note, industry, details, psgc_cities ( name ), psgc_provinces ( name ), psgc_regions ( short_name )`,
    )
    .eq("slug", slug)
    .maybeSingle();
  if (!store) notFound();

  const { data: listings } = await supabase
    .from("listings")
    .select(`${LISTING_CARD_SELECT}, description`)
    .eq("store_id", store.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .overrideTypes<(ListingCardData & { description: string | null })[], { merge: false }>();

  const [{ data: featured }, { trust, badges, flaggedAt }, reviews] = await Promise.all([
    supabase.rpc("store_has_tier", { p_store: store.id, p_min: FEATURE_MIN_RANK.featured }),
    loadStoreTrust(supabase, store.id),
    loadReviews(supabase, { storeId: store.id, direction: "buyer_to_seller" }, 10),
  ]);

  const { data: claims } = await supabase.auth.getClaims();
  const userId = (claims?.claims?.sub as string | undefined) ?? null;
  let saved = false;
  if (userId) {
    const { data } = await supabase.from("favorites").select("id").eq("user_id", userId).eq("store_id", store.id).maybeSingle();
    saved = !!data;
  }
  const [friend, ownerBadges, ownerLinks] = await Promise.all([
    loadFriendInfo(supabase, store.owner_id, userId),
    loadUserBadges(supabase, store.owner_id, store.year_started),
    loadProfileLinks(supabase, store.owner_id),
  ]);
  const tx = await loadTxCounts(supabase, store.owner_id);

  const all = listings ?? [];
  const inStock = all.filter((l) => l.stock_status !== "out_of_stock");
  const out = all.filter((l) => l.stock_status === "out_of_stock");
  const years = yearsInBusinessBadge(store.year_started);
  const where = [store.psgc_cities?.name, store.psgc_provinces?.name, store.psgc_regions?.short_name].filter(Boolean).join(", ");

  const categories = await getCategories();
  const industryCat = categories.find((c) => c.slug === store.industry);
  const info = facts(storeFieldsFor(store.industry), store.details, locale);
  // A store that sells different kinds of things gets one shelf for each main category.
  const kindOf = (l: ListingCardData) => majorOf(l.categories?.slug ?? "");
  const kinds = [...new Set(inStock.map(kindOf))].sort((a, b) => Number(b === store.industry) - Number(a === store.industry));
  const shelves = kinds.length > 1
    ? kinds.map((k) => { const c = categories.find((x) => x.slug === k); return { key: k || "other", title: c ? nameOf(c, locale) : t("store.in_stock"), items: inStock.filter((l) => kindOf(l) === k) }; })
    : [{ key: "all", title: kinds.length && scopeOf(kinds[0]) !== "goods" ? t(`store.shelf.${scopeOf(kinds[0])}`) : t("store.in_stock"), items: inStock }];
  const goneScopes = new Set(out.map((l) => scopeOf(kindOf(l))));
  const goneScope = goneScopes.size === 1 ? [...goneScopes][0] : "goods";

  // An accredited Mapiles seller's properties from flameph.org. The seller also sees the next step here until everything is ready.
  const owner = userId === store.owner_id, realEstate = scopeOf(store.industry) === "property";
  const answer = await loadMapilesList(store.owner_id, readMapilesAsk({})), shows = showsOn(answer.list, realEstate);
  const mapiles = (
    <>
      {shows && <MapilesShelf list={answer.list!} slug={store.slug} owner={owner} skip={all.flatMap((l) => codeIn(l.description) ?? [])} t={t} />}
      {owner && realEstate && <MapilesGuide store={await myStore(supabase, store.owner_id)} answer={answer} from={`/store/${store.slug}`} t={t} />}
    </>
  );

  return (
    <div className="space-y-6">
      <FlagBanner flaggedAt={flaggedAt} t={t} />
      <header className="rounded-3xl border border-border bg-white p-5">
        <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={store.logo_url ? imageUrl(store.logo_url, "store-assets") : "/brand/logo-mark.webp"}
            alt=""
            className="h-20 w-20 shrink-0 rounded-2xl border border-border bg-white object-contain"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold text-brand-dark">{store.name}</h1>
            {store.tagline && <p className="text-sm text-muted-foreground">{store.tagline}</p>}
            {industryCat && <p className="mt-1 text-sm font-semibold"><Link href={`/search?category=${industryCat.slug}`} className="text-brand hover:underline">{nameOf(industryCat, locale)}</Link></p>}
            <div className="mt-2 flex flex-wrap gap-1.5">
              <SellerTypeBadge type={store.seller_type} t={t} />
              <VerificationBadge level={store.verification_level} t={t} />
              {years && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-strong">{t("store.years", { n: years })}</span>}
              {featured && <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold text-white">★ {t("store.featured")}</span>}
              <EarnedBadges codes={badges} t={t} />
              <ApprovedBadges badges={ownerBadges.badges} yearsSince={ownerBadges.yearsSince} t={t} />
              <Suspense fallback={null}><FlameBadgeChip ownerId={store.owner_id} /></Suspense>
            </div>
          </div>
        </div>

        <ul className="mt-4 grid gap-1.5 text-sm text-muted-foreground sm:grid-cols-2">
          <li className="flex items-center gap-2">
            <MapPin size={16} className="shrink-0" aria-hidden /> {[store.address_note, where].filter(Boolean).join(", ") || "—"}
          </li>
          <li className="flex items-center gap-2">
            <Calendar size={16} aria-hidden />
            {t("store.member_since", { date: new Date(store.created_at).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", year: "numeric" }) })}
          </li>
          {store.contact_phone && (
            <li className="flex items-center gap-2">
              <Phone size={16} aria-hidden />
              <a href={`tel:${store.contact_phone.replace(/[^\d+]/g, "")}`} className="font-medium text-brand underline">{store.contact_phone}</a>
            </li>
          )}
        </ul>
        {/* The owner's social & contact links, plus the store's own Facebook / website (shown once even if both list it). */}
        <ProfileLinks
          links={ownerLinks}
          extra={[
            ...(store.facebook_url ? [{ kind: "facebook_page", value: store.facebook_url, label: null }] : []),
            ...(store.website_url ? [{ kind: "website", value: store.website_url, label: null }] : []),
          ]}
          t={t}
          title
          className="mt-3"
        />
        {store.description && <p className="mt-3 whitespace-pre-line text-sm">{store.description}</p>}

        {info.length > 0 && (
          <section aria-labelledby="good-to-know" className="mt-4 rounded-2xl bg-muted p-4">
            <h2 id="good-to-know" className="mb-3 font-bold text-brand-dark">{t("store.facts_show")}</h2>
            <FactList facts={info} />
          </section>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {userId === store.owner_id && (
            <>
              <Link href="/my/store" className={buttonClass("primary", "md", "h-11")}>{t("store.edit_link")}</Link>
              <Link href="/sell/new" className={buttonClass("accent", "md", "h-11")}>{t("nav.post_free")}</Link>
              <Link href="/my/listings" className={buttonClass("outline", "md", "h-11")}>{t("my.title")}</Link>
            </>
          )}
          {userId && userId !== store.owner_id && (
            <form action={startConversation.bind(null, store.id, null)}>
              <button className={buttonClass("accent", "md", "h-11 gap-2")}>
                <MessageCircle size={20} aria-hidden /> {t("store.message")}
              </button>
            </form>
          )}
          {!userId && (
            <SignInButton className={buttonClass("accent", "md", "h-11 gap-2")}>
              <MessageCircle size={20} aria-hidden /> {t("store.message")}
            </SignInButton>
          )}
          {userId !== store.owner_id && <FriendButton targetUserId={store.owner_id} initialAdded={friend.added} signedIn={!!userId} />}
          {userId !== store.owner_id && <FavoriteButton storeId={store.id} initialSaved={saved} label />}
          <ShareButton title={store.name} />
          <Link href={`/store/${store.slug}/sheet`} className="btn inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 font-semibold">
            <FileText size={20} aria-hidden /> {t("sheet.open")}
          </Link>
        </div>
        <p className="mt-3 rounded-xl bg-brand-soft p-3 text-xs text-brand-dark">{t("store.trust_note")}</p>
      </header>

      <p className="-mt-3 flex flex-wrap gap-x-4 gap-y-1 px-1"><FriendStats info={friend} t={t} /><TxStats counts={tx} t={t} /></p>
      <FlameAdSlot slot="BUSINESS_PROFILE" region={store.psgc_regions?.short_name?.toLowerCase().replace(/[^a-z0-9]+/g,"-")} />
      <StoreTrustCard trust={trust} t={t} />

      {/* An approved Mapiles partner's list from flameph.org, first when the store has nothing of its own yet. */}
      {inStock.length === 0 && mapiles}
      {(inStock.length > 0 || !shows) && shelves.map((shelf) => (
        <section key={shelf.key} aria-labelledby={`shelf-${shelf.key}`} data-shelf={shelf.key}>
          <h2 id={`shelf-${shelf.key}`} className="mb-3 text-lg font-bold text-brand-dark">
            {shelf.title} ({shelf.items.length})
          </h2>
          {shelf.items.length ? <ListingGrid items={shelf.items} t={t} locale={locale} /> : <p className="rounded-2xl bg-muted p-8 text-center text-muted-foreground">{t("store.empty")}</p>}
        </section>
      ))}

      {inStock.length > 0 && mapiles}

      {out.length > 0 && (
        <section aria-labelledby="out">
          <h2 id="out" className="mb-3 text-lg font-bold text-muted-foreground">
            {goneScope === "goods" ? t("store.out_of_stock") : t(`store.gone.${goneScope}`)} ({out.length})
          </h2>
          <ListingGrid items={out} t={t} locale={locale} />
        </section>
      )}

      <section aria-labelledby="revs">
        <h2 id="revs" className="mb-3 text-lg font-bold text-brand-dark">
          {t("reviews.title")}
        </h2>
        <ReviewList reviews={reviews} t={t} />
      </section>

      {userId !== store.owner_id && <ReportButton targetType="store" targetId={store.id} userId={userId} />}
    </div>
  );
}

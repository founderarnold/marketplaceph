import type { Metadata, Viewport } from "next";
import { ChatAlerts } from "@/components/chat/chat-sounds";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import { AuthModal } from "@/components/auth/auth-modal";
import { SessionSync } from "@/components/auth/session-sync";
import { getAuthProviders } from "@/lib/auth-providers";
import { BottomNav } from "@/components/layout/bottom-nav";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Footer, Header } from "@/components/layout/header";
import { RegisterSW } from "@/components/layout/register-sw";
import { SiteChrome } from "@/components/layout/site-chrome";
import { LocaleProvider } from "@/lib/i18n/client";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { isStaff as isStaffRole } from "@/lib/roles";
import { firstNameOf } from "@/lib/first-name";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "swap" });

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "MarketplacePH — Post for FREE. Buy Local. Sell Nationwide.", template: "%s · MarketplacePH" },
  description:
    "The MSME-first online marketplace for the Philippines. Post products and services for free, find trusted local sellers and suppliers, and connect directly.",
  applicationName: "MarketplacePH",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/favicon-64.png", apple: "/icons/apple-touch-icon.png" },
  openGraph: {
    siteName: "MarketplacePH",
    type: "website",
    locale: "en_PH",
    images: [{ url: "/brand/logo-wordmark.webp", width: 720, height: 329, alt: "MarketplacePH Online Store" }],
  },
  twitter: { card: "summary_large_image" },
  other: { "facebook-domain-verification": "hlfdj81u1zrmojcc7aoshqsys0hwzl" },
};

export const viewport: Viewport = { themeColor: "#0b4fd1", width: "device-width", initialScale: 1 };

/** Request-time shell (reads language + session). The static part is the skeleton below. */
async function Shell({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getT();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // All header badges, role and plan tier in ONE indexed database call (see migration 20261017000001).
  const me = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  const [counts, name] = me
    ? await Promise.all([
        supabase.rpc("my_header_counts").then((r) => r.data?.[0]),
        supabase.from("profiles").select("display_name").eq("id", me).maybeSingle().then((r) => firstNameOf(r.data?.display_name)),
      ])
    : [undefined, null];
  const unread = counts?.notifications ?? 0;
  const cartCount = counts?.cart ?? 0;
  const msgUnread = counts?.messages ?? 0;
  const staff = isStaffRole(counts?.role);
  // Membership tier rank, so the Sell menu can mark which paid tools are still locked (null = signed out).
  const rank = data?.claims ? (counts?.tier ?? 0) : null;
  return (
    <LocaleProvider locale={locale}>
      <SiteChrome>
        <Header signedIn={!!data?.claims} unread={unread} cartCount={cartCount} isStaff={staff} msgUnread={msgUnread} rank={rank} name={name} t={t} />
      </SiteChrome>
      {/* min-height keeps the footer below the fold while page content streams in (prevents layout shift) */}
      <main className="mx-auto min-h-[85svh] w-full max-w-6xl flex-1 px-4 py-4 pb-24 md:pb-8">{children}</main>
      <SiteChrome>
        <Footer t={t} />
        <AnnouncementBar signedIn={!!data?.claims} />
        <BottomNav unread={msgUnread} />
      </SiteChrome>
      {!data?.claims && <AuthModal providers={await getAuthProviders()} />}
      <SessionSync signedIn={!!data?.claims} />
      {typeof data?.claims?.sub === "string" && <ChatAlerts me={data.claims.sub} />}
      <RegisterSW />
    </LocaleProvider>
  );
}

function ShellFallback() {
  return (
    <>
      <div className="h-[160px] border-b border-border bg-white md:h-[108px]" aria-hidden />
      <div className="mx-auto min-h-[85svh] w-full max-w-6xl flex-1 px-4 py-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      </div>
    </>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Suspense fallback={<ShellFallback />}>
          <Shell>{children}</Shell>
        </Suspense>
      </body>
    </html>
  );
}

import { NextResponse, type NextRequest } from "next/server";
import { getJobNews } from "@/lib/job-news-server";

export const maxDuration = 60;

/**
 * Every 4 hours (see vercel.json): opens the job news so the shared copy is read again even when nobody is visiting.
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const news = await getJobNews();
  const sources: Record<string, number> = {};
  for (const h of news?.items ?? []) sources[h.source] = (sources[h.source] ?? 0) + 1;
  return NextResponse.json({ ok: !!news, readAt: news?.readAt ?? null, sources }, { status: news ? 200 : 503 });
}

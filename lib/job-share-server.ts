import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { JOB_SLUG } from "@/lib/jobs";
import type { JobShareRow } from "@/lib/job-share";
import { createPublicClient } from "@/lib/supabase/server";

const SEL = "id, slug, title, company_name, description, work_setup, employment_type, salary_min, salary_max, salary_period, vacancies, psgc_cities ( name ), psgc_provinces ( name )";

export type JobShareData = JobShareRow & { id: string; slug: string | null };

/**
 * An ACTIVE job post for its link preview, read without cookies (only active posts are visible to visitors, so a draft
 * never shows in a preview). Kept a few minutes: link-preview robots ask for the page and the picture at once.
 */
export async function jobForShare(key: string): Promise<JobShareData | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`job-share-${key}`);
  const col = z.uuid().safeParse(key).success ? "id" : JOB_SLUG.test(key) && key.length <= 100 ? "slug" : null;
  if (!col) return null;
  const pub = createPublicClient();
  let { data } = await pub.from("job_posts").select(SEL).eq("status", "active").eq(col, key).maybeSingle();
  if (!data && col === "slug") ({ data } = await pub.from("job_posts").select(SEL).eq("status", "active").contains("old_slugs", [key]).limit(1).maybeSingle());
  return (data as unknown as JobShareData | null) ?? null;
}

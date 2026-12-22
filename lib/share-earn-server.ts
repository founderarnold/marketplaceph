import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { hubCall, ssoEnabled } from "@/lib/flame-sso";
import { FINAL_RESULTS, shareEvent } from "@/lib/share-earn";

type Due = { order_id: string; link: string; buyer_id: string; kind: "sale" | "void"; completed_at: string | null };

/**
 * Sends FLAME PH the Share and earn orders that are due (completed, or disputed/cancelled after a sale was sent), at
 * most 10 at a time. Runs right after a buyer confirms receipt, opens a dispute or cancels, and once a day as a retry.
 * Never throws. Each order is marked with FLAME PH's answer; a failure is tried again (up to 10 times).
 */
export async function sendShareSales(): Promise<number> {
  try {
    if (!ssoEnabled()) return 0;
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("share_sales_due");
    if (error || !Array.isArray(data) || data.length === 0) return 0;
    const rows = (data as Due[]).slice(0, 10);
    const events = await Promise.all(rows.map(async (r) => {
      if (r.kind === "void") return shareEvent(r, null);
      const { data: u } = await admin.auth.admin.getUserById(r.buyer_id);
      const sub = (u?.user?.app_metadata as { flame_sub?: unknown } | undefined)?.flame_sub;
      return shareEvent(r, typeof sub === "string" ? sub : null);
    }));
    const res = await hubCall<{ results?: { order: string; result: string }[] }>("/api/ecosystem/share-sales", "share-sale", { events }, 8000);
    const answers = new Map((res?.results ?? []).map((x) => [x.order, x.result]));
    for (const r of rows) {
      const result = answers.get(r.order_id) ?? "failed";
      await admin.rpc("share_sale_sent", { p_order: r.order_id, p_kind: r.kind, p_result: result, p_final: FINAL_RESULTS.includes(result) });
    }
    return rows.length;
  } catch {
    return 0;
  }
}

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("NegosyoDepot fulfillment integration contract", () => {
  it("keeps inventory authoritative and prevents oversell/replay", () => {
    const migration = readFileSync("supabase/migrations/20261207000002_fulfillment_integration.sql", "utf8");
    expect(migration).toMatch(/where id=target_listing for update/i);
    expect(migration).toMatch(/inventory_version<>target_expected_version/i);
    expect(migration).toMatch(/quantity_on_hand<target_quantity/i);
    expect(migration).toMatch(/source_event_id text not null unique/i);
    expect(migration).toMatch(/on conflict\(event_id\) do nothing/i);
    expect(migration).toMatch(/revoke all on function public\.reserve_fulfillment_inventory/i);
    expect(migration).toMatch(/fulfillment_inventory_adjustments/i);
    expect(migration).not.toMatch(/\bdrop\s+(?:constraint|table|column)\b/i);
  });

  it("uses signed delivery with bounded retries, dead letters, and reconciliation", () => {
    const helper = readFileSync("lib/negosyodepot-integration.ts", "utf8");
    const outbox = readFileSync("app/api/integrations/negosyodepot/outbox/route.ts", "utf8");
    const reconcile = readFileSync("app/api/integrations/negosyodepot/reconcile/route.ts", "utf8");
    expect(helper).toMatch(/createHmac\("sha256"/);
    expect(helper).toMatch(/Math\.abs\([\s\S]*?>300/);
    expect(outbox).toMatch(/AbortSignal\.timeout\(10000\)/);
    expect(outbox).toMatch(/attempts>=8/);
    expect(outbox).toMatch(/dead_letter/);
    expect(reconcile).toMatch(/deadLetter/);
    expect(reconcile).toMatch(/requeued/);
  });
});

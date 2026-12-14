import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

// These additive integration tables are not in the generated database type until the hosted migration is applied.
export const createIntegrationAdminClient = (): SupabaseClient => createAdminClient() as unknown as SupabaseClient;

function secret() {
  const value = process.env.INTEGRATION_EVENT_SIGNING_SECRET;
  if (!value || value.length < 32) throw new Error("integration_signing_secret_not_configured");
  return value;
}

export function integrationSignature(timestamp: string, eventId: string, body: string) {
  return createHmac("sha256", secret()).update(`${timestamp}.${eventId}.${body}`).digest("hex");
}

export function verifyIntegrationSignature(timestamp: string, eventId: string, body: string, signature: string) {
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || Math.abs(Math.floor(Date.now()/1000)-seconds)>300) return false;
  if (!/^[A-Za-z0-9._:-]{8,200}$/.test(eventId) || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = Buffer.from(integrationSignature(timestamp,eventId,body),"hex"), supplied=Buffer.from(signature,"hex");
  return expected.length===supplied.length && timingSafeEqual(expected,supplied);
}

export function workerAuthorized(req: Request) {
  const value=process.env.INTEGRATION_WORKER_SECRET;
  return !!value && value.length>=32 && req.headers.get("authorization")===`Bearer ${value}`;
}

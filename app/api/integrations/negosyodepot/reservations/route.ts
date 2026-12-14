import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createIntegrationAdminClient, verifyIntegrationSignature } from "@/lib/negosyodepot-integration";

type ReservationEvent = {
  type?: string;
  aggregateId?: string;
  data?: { sourceSkuId?: unknown; quantity?: unknown; expectedInventoryVersion?: unknown; expiresAt?: unknown; reason?: unknown };
};

export async function POST(req: Request) {
  const raw=await req.text();
  if(Buffer.byteLength(raw)>64*1024)return NextResponse.json({error:"request_too_large"},{status:413});
  const eventId=req.headers.get("x-event-id")??"",timestamp=req.headers.get("x-event-timestamp")??"",signature=req.headers.get("x-event-signature")??"";
  try{if(!verifyIntegrationSignature(timestamp,eventId,raw,signature))return NextResponse.json({error:"invalid_event_signature"},{status:401})}catch{return NextResponse.json({error:"integration_not_configured"},{status:503})}
  let event:ReservationEvent;try{event=JSON.parse(raw) as ReservationEvent}catch{return NextResponse.json({error:"invalid_json"},{status:400})}
  const reservationId=event.aggregateId;
  const requested=event?.type==="fulfillment.reservation.requested";
  const releaseRequested=event?.type==="fulfillment.reservation.release_requested";
  if((!requested&&!releaseRequested)||typeof reservationId!=="string"||!/^[0-9a-f-]{36}$/i.test(reservationId)||!event.data)return NextResponse.json({error:"invalid_event"},{status:400});
  const listingId=String(event.data.sourceSkuId??""),quantity=Number(event.data.quantity),version=Number(event.data.expectedInventoryVersion);
  const expiresAt=String(event.data.expiresAt??"");
  if(requested&&(!/^[0-9a-f-]{36}$/i.test(listingId)||!Number.isSafeInteger(quantity)||quantity<1||!Number.isSafeInteger(version)||version<1||Number.isNaN(Date.parse(expiresAt))))return NextResponse.json({error:"invalid_reservation"},{status:400});
  const releaseReason=event.data.reason;
  if(releaseRequested&&releaseReason!=="released"&&releaseReason!=="expired")return NextResponse.json({error:"invalid_release_reason"},{status:400});
  const admin=createIntegrationAdminClient(),payloadHash=createHash("sha256").update(raw).digest("hex");
  const inbox=await admin.from("negosyodepot_integration_inbox").insert({source_event_id:eventId,event_type:event.type,payload_sha256:payloadHash,status:"processing"});
  if(inbox.error){
    if(inbox.error.code!=="23505")return NextResponse.json({error:"inbox_unavailable"},{status:503});
    const existing=await admin.from("negosyodepot_integration_inbox").select("status,payload_sha256").eq("source_event_id",eventId).maybeSingle();
    if(existing.error||!existing.data)return NextResponse.json({error:"inbox_unavailable"},{status:503});
    if(existing.data.payload_sha256!==payloadHash)return NextResponse.json({error:"event_id_payload_conflict"},{status:409});
    if(existing.data.status==="succeeded")return NextResponse.json({ok:true,duplicate:true});
    if(existing.data.status!=="failed")return NextResponse.json({error:"event_processing"},{status:503});
    const retry=await admin.from("negosyodepot_integration_inbox").update({status:"processing",last_error_code:null}).eq("source_event_id",eventId).eq("status","failed").select("source_event_id").maybeSingle();
    if(retry.error||!retry.data)return NextResponse.json({error:"event_processing"},{status:503});
  }
  const result=requested
    ? await admin.rpc("reserve_fulfillment_inventory",{target_reservation:reservationId,target_listing:listingId,target_quantity:quantity,target_expected_version:version,target_event_id:eventId,target_expires_at:expiresAt})
    : await admin.rpc("release_fulfillment_inventory",{target_reservation:reservationId,target_event_id:eventId,target_reason:releaseReason});
  if(result.error){await admin.from("negosyodepot_integration_inbox").update({status:"failed",last_error_code:String(result.error.message).slice(0,120)}).eq("source_event_id",eventId);return NextResponse.json({error:"reservation_failed"},{status:422})}
  await admin.from("negosyodepot_integration_inbox").update({status:"succeeded",processed_at:new Date().toISOString()}).eq("source_event_id",eventId);
  return NextResponse.json({ok:true,reservation:result.data?.[0]},{status:202});
}

import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { integrationSignature,workerAuthorized } from "@/lib/negosyodepot-integration";

export async function POST(req:Request){
 if(!workerAuthorized(req))return NextResponse.json({error:"worker_unauthorized"},{status:401});
 const destination=process.env.NEGOSYODEPOT_INTEGRATION_EVENTS_URL;if(!destination)return NextResponse.json({error:"destination_not_configured"},{status:503});
 const admin=createAdminClient(),now=new Date().toISOString(),selected=await admin.from("negosyodepot_integration_outbox").select("*").in("status",["pending","failed"]).lte("next_attempt_at",now).order("created_at").limit(25);
 if(selected.error)return NextResponse.json({error:"outbox_unavailable"},{status:503});let succeeded=0,failed=0;
 for(const event of selected.data??[]){
  const claimed=await admin.from("negosyodepot_integration_outbox").update({status:"processing",attempt_count:event.attempt_count+1}).eq("id",event.id).in("status",["pending","failed"]).select("id").maybeSingle();if(!claimed.data)continue;
  let data:Record<string,unknown>=event.payload && typeof event.payload==="object" && !Array.isArray(event.payload)?event.payload:{};
  if(event.event_type==="marketplace.catalog.upserted"){
   const listing=await admin.from("listings").select("id,store_id,title,description,status,price_min,catalog_version,price_version,inventory_version,updated_at,listing_images(path,position)").eq("id",event.aggregate_id).maybeSingle();
   if(listing.data)data={...data,imageUrls:(listing.data.listing_images??[]).sort((a,b)=>a.position-b.position).map(image=>image.path),skus:[{sourceSkuId:listing.data.id,merchantSku:null,publicationState:listing.data.status==="active"?"published":"unpublished",priceMinor:listing.data.price_min==null?null:Math.round(Number(listing.data.price_min)*100),priceVersion:listing.data.price_version,inventoryVersion:listing.data.inventory_version,approvedPublic:listing.data.status==="active",sourceUpdatedAt:listing.data.updated_at}]};
  }
  const body=JSON.stringify({type:event.event_type,aggregateId:event.aggregate_id,aggregateVersion:event.aggregate_version,data}),timestamp=String(Math.floor(Date.now()/1000));
  try{const response=await fetch(destination,{method:"POST",headers:{"content-type":"application/json","x-event-id":event.event_id,"x-event-timestamp":timestamp,"x-event-signature":integrationSignature(timestamp,event.event_id,body)},body,signal:AbortSignal.timeout(10000)});if(!response.ok)throw new Error(`http_${response.status}`);await admin.from("negosyodepot_integration_outbox").update({status:"succeeded",processed_at:new Date().toISOString(),last_error_code:null}).eq("id",event.id);succeeded++}
  catch(error){const attempts=event.attempt_count+1,dead=attempts>=8;await admin.from("negosyodepot_integration_outbox").update({status:dead?"dead_letter":"failed",last_error_code:error instanceof Error?error.message.slice(0,120):"dispatch_failed",next_attempt_at:new Date(Date.now()+Math.min(3600,2**attempts*15)*1000).toISOString()}).eq("id",event.id);failed++}
 }
 return NextResponse.json({ok:true,processed:succeeded+failed,succeeded,failed});
}


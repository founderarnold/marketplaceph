import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { workerAuthorized } from "@/lib/negosyodepot-integration";

export async function GET(req:Request){
 if(!workerAuthorized(req))return NextResponse.json({error:"worker_unauthorized"},{status:401});
 const admin=createAdminClient();
 const [pending,failed,dead,reservations]=await Promise.all([
  admin.from("negosyodepot_integration_outbox").select("id",{count:"exact",head:true}).eq("status","pending"),
  admin.from("negosyodepot_integration_outbox").select("id",{count:"exact",head:true}).eq("status","failed"),
  admin.from("negosyodepot_integration_outbox").select("id",{count:"exact",head:true}).eq("status","dead_letter"),
  admin.from("fulfillment_reservations").select("status").in("status",["accepted","rejected"]),
 ]);
 const reservationCounts=(reservations.data??[]).reduce<Record<string,number>>((counts,row)=>{counts[row.status]=(counts[row.status]??0)+1;return counts},{});
 return NextResponse.json({ok:true,outbox:{pending:pending.count??0,failed:failed.count??0,deadLetter:dead.count??0},reservations:reservationCounts});
}

export async function POST(req:Request){
 if(!workerAuthorized(req))return NextResponse.json({error:"worker_unauthorized"},{status:401});
 const body=await req.json().catch(()=>null) as {eventIds?:unknown}|null,eventIds=Array.isArray(body?.eventIds)?body!.eventIds.filter(x=>typeof x==="string").slice(0,100):[];
 if(!eventIds.length)return NextResponse.json({error:"event_ids_required"},{status:400});
 const admin=createAdminClient(),updated=await admin.from("negosyodepot_integration_outbox").update({status:"pending",next_attempt_at:new Date().toISOString(),last_error_code:null}).in("event_id",eventIds).in("status",["failed","dead_letter"]).select("event_id");
 return NextResponse.json({ok:!updated.error,requeued:updated.data?.length??0},{status:updated.error?503:200});
}


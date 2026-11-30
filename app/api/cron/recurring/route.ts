import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest,NextResponse } from "next/server";
import { todayKolkata } from "@/lib/format";

export const runtime="nodejs";
export async function GET(request:NextRequest){
  const secret=process.env.CRON_SECRET;const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const supplied=request.headers.get("authorization")?.replace(/^Bearer\s+/i,"")??"";
  if(!secret||!serviceKey||!url)return NextResponse.json({error:"Recurring auto-recording is not configured."},{status:503});
  const expected=Buffer.from(secret);const actual=Buffer.from(supplied);if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return NextResponse.json({error:"Unauthorized."},{status:401});
  const admin=createClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});const today=todayKolkata();
  const {data:schedules,error}=await admin.from("recurring_expenses").select("id").eq("is_active",true).eq("auto_record",true).lte("next_due_on",today).limit(100);
  if(error)return NextResponse.json({error:"Could not load due recurring schedules."},{status:500});
  let recorded=0;let skipped=0;const failures:string[]=[];
  for(const schedule of schedules??[]){const {data,error:rpcError}=await admin.rpc("record_due_recurring_payment",{p_schedule_id:schedule.id,p_user_id:null});if(rpcError){failures.push(schedule.id);continue;}if(data)recorded++;else skipped++;}
  return NextResponse.json({date:today,checked:schedules?.length??0,recorded,skipped,failed:failures.length,failedIds:failures},{status:failures.length?207:200});
}

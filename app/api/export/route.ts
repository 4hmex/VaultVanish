import { NextRequest,NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { amount } from "@/lib/calculations";
import { todayKolkata,monthRange } from "@/lib/format";

type Row={id:string;title:string;amount_paise:number|string;transaction_date:string;transaction_time:string;payment_method:string;description:string;categories?:{name:string}|null};
function validDate(value:string){return /^\d{4}-\d{2}-\d{2}$/.test(value);}
function csv(value:unknown){const s=String(value??"");return `"${s.replaceAll('"','""')}"`;}
function xml(value:unknown){return String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");}
function workbook(rows:(string|number)[][]){const body=rows.map(row=>`<Row>${row.map(value=>{const numeric=typeof value==="number"&&Number.isFinite(value);return `<Cell><Data ss:Type="${numeric?"Number":"String"}">${xml(value)}</Data></Cell>`;}).join("")}</Row>`).join("");return `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="VaultVanish"><Table>${body}</Table></Worksheet></Workbook>`;}
export async function GET(request:NextRequest){
  const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
  const params=request.nextUrl.searchParams;const format=params.get("format")==="xls"?"xls":"csv";const summary=params.get("summary")==="monthly";const month=params.get("month")??todayKolkata().slice(0,7);const bounds=summary&&/^\d{4}-\d{2}$/.test(month)?monthRange(`${month}-01`):null;
  const from=bounds?.start??(params.get("from")&&validDate(params.get("from")!)?params.get("from")!:"");const to=bounds?.end??(params.get("to")&&validDate(params.get("to")!)?params.get("to")!:"");
  let rows:Row[]=[];for(let offset=0;;offset+=1000){let query=supabase.from("expenses").select("id,title,amount_paise,transaction_date,transaction_time,payment_method,description,categories(name)").eq("user_id",user.id).order("transaction_date").order("transaction_time").range(offset,offset+999);if(from)query=query.gte("transaction_date",from);if(to)query=query.lte("transaction_date",to);const {data,error}=await query;if(error)return NextResponse.json({error:"Could not export expenses."},{status:500});const batch=(data??[]) as unknown as Row[];rows=rows.concat(batch);if(batch.length<1000)break;}
  let values:(string|number)[][];let name:string;
  if(summary){const categories=new Map<string,Row[]>();rows.forEach(row=>{const label=row.categories?.name??"Other";categories.set(label,[...(categories.get(label)??[]),row]);});values=[["Category","Total spent (INR)","Transactions","Average transaction (INR)","Largest expense (INR)"]];for(const [label,items] of [...categories.entries()].sort((a,b)=>a[0].localeCompare(b[0]))){const total=items.reduce((s,row)=>s+amount(row.amount_paise),0);values.push([label,total/100,items.length,total/items.length/100,Math.max(...items.map(row=>amount(row.amount_paise)))/100]);}values.push(["Overall",rows.reduce((s,row)=>s+amount(row.amount_paise),0)/100,rows.length,rows.length?rows.reduce((s,row)=>s+amount(row.amount_paise),0)/rows.length/100:0,rows.length?Math.max(...rows.map(row=>amount(row.amount_paise)))/100:0]);name=`vaultvanish-monthly-summary-${month}`;}
  else{values=[["Date","Time","Title","Category","Amount (INR)","Payment method","Notes"]];rows.forEach(row=>values.push([row.transaction_date,row.transaction_time,row.title,row.categories?.name??"Other",amount(row.amount_paise)/100,row.payment_method,row.description]));name=`vaultvanish-expenses-${from||"all"}-${to||"dates"}`;}
  if(format==="xls"){return new NextResponse(workbook(values),{headers:{"Content-Type":"application/vnd.ms-excel; charset=utf-8","Content-Disposition":`attachment; filename="${name}.xls"`}});}
  const content="\ufeff"+values.map(row=>row.map(csv).join(",")).join("\r\n");return new NextResponse(content,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="${name}.csv"`}});
}

import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code=request.nextUrl.searchParams.get("code");
  const rawNext=request.nextUrl.searchParams.get("next")??"/dashboard";
  const next=rawNext.startsWith("/")&&!rawNext.startsWith("//")?rawNext:"/dashboard";
  if(!code)return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent("Email confirmation was cancelled or failed. Please try again.")}`,request.url));
  const supabase=await createClient();const {error}=await supabase.auth.exchangeCodeForSession(code);
  if(error)return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent("Could not complete authentication. Check the Supabase auth URL configuration and try again.")}`,request.url));
  return NextResponse.redirect(new URL(next,request.url));
}

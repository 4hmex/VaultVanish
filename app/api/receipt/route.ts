import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Receipt not found." }, { status: 404 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data: expense, error } = await supabase
    .from("expenses")
    .select("receipt_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error || !expense?.receipt_path) return NextResponse.json({ error: "Receipt not found." }, { status: 404 });

  const { data, error: storageError } = await supabase.storage.from("receipts").createSignedUrl(expense.receipt_path, 60);
  if (storageError || !data?.signedUrl) return NextResponse.json({ error: "Could not open receipt." }, { status: 502 });

  const response = NextResponse.redirect(data.signedUrl);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

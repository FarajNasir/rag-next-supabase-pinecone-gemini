import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = await supabaseServer();

    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      return NextResponse.json({ user: null, profile: null }, { status: 200 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id,name,role")
      .eq("id", data.user.id)
      .single();

    return NextResponse.json({
      user: data.user,
      profile,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Failed" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password } = body;

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "name, email, password are required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const userId = data.user.id;

    // ✅ FIX: upsert profile
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .upsert(
        [
          {
            id: userId,
            name,
            role: "user",
          },
        ],
        { onConflict: "id" }
      );

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "User created successfully",
      userId,
      email,
      name,
      role: "user",
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Signup failed" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            res.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const { data } = await supabase.auth.getUser();
  const user = data.user;

  const path = req.nextUrl.pathname;

  // user not logged in
  if (!user) {
    if (path.startsWith("/upload") || path.startsWith("/chat")) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    return res;
  }

  // ✅ Fetch role from profiles table
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = profile?.role || "user";

  // ✅ If logged in, block login/signup
  if (path === "/login" || path === "/signup") {
    if (role === "admin") {
      return NextResponse.redirect(new URL("/upload", req.url));
    }
    return NextResponse.redirect(new URL("/chat", req.url));
  }

  // ✅ Protect admin upload route
  if (path.startsWith("/upload")) {
    if (role !== "admin") {
      return NextResponse.redirect(new URL("/chat", req.url));
    }
  }

  // ✅ Chat allowed for both user/admin
  if (path.startsWith("/chat")) {
    return res;
  }

  return res;
}

export const config = {
  matcher: ["/upload/:path*", "/chat/:path*", "/login", "/signup"],
};

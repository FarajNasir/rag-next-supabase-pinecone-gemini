import { createClient } from "@supabase/supabase-js";

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!, // ✅ MUST be service role key
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);
 
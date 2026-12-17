import { createClient } from "@supabase/supabase-js";
export const db =
  process.env.NEXT_PUBLIC_FOOTBALLIQ_CLOUD !== "0" &&
  process.env.NEXT_PUBLIC_SUPABASE_URL
    ? createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_KEY!,
      )
    : null;

import { createClient } from "@supabase/supabase-js";

// Hanya untuk kode server
export const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

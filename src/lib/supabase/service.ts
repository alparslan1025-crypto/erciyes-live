import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Servis rolü anahtarıyla çalışan, RLS'yi tamamen atlayan istemci.
 * SADECE sunucu tarafında (route handler / server action) kullanılmalıdır.
 * Asla tarayıcıya gönderilmemelidir.
 */
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

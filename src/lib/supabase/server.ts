import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Server Component / Server Action / Route Handler içinde kullanılacak Supabase
 * istemcisi. Kullanıcının (yöneticinin) oturum çerezine bağlıdır; giriş yapmışsa
 * RLS politikalarında "authenticated" rolüyle işlem yapar.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // Server Component içinden çağrılırsa (middleware olmadan) yok sayılır.
          }
        },
        remove(name: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value: "", ...options });
          } catch {
            // bkz. yukarıdaki not
          }
        },
      },
    }
  );
}

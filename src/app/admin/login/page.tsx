import { signIn } from "@/lib/actions";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-6">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold tracking-widest text-navy/60">ERCİYES LIVE</p>
        <h1 className="mt-1 text-2xl font-bold text-navy">Yönetici Girişi</h1>
        <p className="mt-1 text-sm text-gray-500">
          Supabase Authentication üzerinde tanımlı e-posta ve şifrenizle giriş yapın.
        </p>

        <form action={signIn} className="mt-6 flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-navy">E-posta</label>
            <input
              type="email"
              name="email"
              required
              className="w-full rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
              placeholder="egitmen@erciyes.edu.tr"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-navy">Şifre</label>
            <input
              type="password"
              name="password"
              required
              className="w-full rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-bordo/10 px-3 py-2 text-sm font-medium text-bordo">
              Giriş başarısız: {error}
            </p>
          )}

          <button
            type="submit"
            className="mt-2 rounded-lg bg-navy px-4 py-3 font-semibold text-white transition hover:bg-navy-light"
          >
            Giriş Yap
          </button>
        </form>

        <p className="mt-6 text-xs text-gray-400">
          Hesabınız yoksa README dosyasındaki &quot;Supabase Authentication&quot; adımını
          izleyerek bir yönetici kullanıcısı oluşturun.
        </p>
      </div>
    </main>
  );
}

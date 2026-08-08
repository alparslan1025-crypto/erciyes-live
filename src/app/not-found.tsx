import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-xs font-semibold tracking-widest text-navy/60">ERCİYES LIVE</p>
      <h1 className="text-2xl font-bold text-navy">Oturum bulunamadı</h1>
      <p className="max-w-sm text-sm text-gray-500">
        Bu bağlantı geçersiz olabilir ya da oturum artık aktif değil. Eğitmeninizden güncel
        QR kodu veya oturum kodunu isteyin.
      </p>
      <Link
        href="/join"
        className="mt-2 rounded-lg bg-navy px-5 py-2.5 font-semibold text-white hover:bg-navy-light"
      >
        Kod ile Katıl
      </Link>
    </main>
  );
}

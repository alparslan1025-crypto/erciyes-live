import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold tracking-widest text-navy/60">
        ERCİYES NEFROLOJİ BD
      </p>
      <h1 className="mt-3 text-4xl font-bold text-navy sm:text-5xl">ERCİYES LIVE</h1>
      <p className="mt-2 text-lg text-bordo font-medium">Sor. Cevapla. Tartış.</p>

      <div className="mt-10 flex w-full max-w-sm flex-col gap-3">
        <Link
          href="/join"
          className="rounded-xl bg-navy px-6 py-4 text-lg font-semibold text-white shadow-sm transition hover:bg-navy-light"
        >
          Katılımcıyım — Oturuma Katıl
        </Link>
        <Link
          href="/admin"
          className="rounded-xl border-2 border-navy px-6 py-4 text-lg font-semibold text-navy transition hover:bg-navy hover:text-white"
        >
          Eğitmen / Yönetici Girişi
        </Link>
      </div>
    </main>
  );
}

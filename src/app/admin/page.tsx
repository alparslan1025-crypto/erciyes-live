import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createSession, signOut } from "@/lib/actions";
import type { SessionRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const { data: sessions } = await supabase
    .from("sessions")
    .select("*")
    .order("created_at", { ascending: false });

  const activeSessions = (sessions as SessionRow[] | null)?.filter((s) => s.status === "active") ?? [];
  const closedSessions = (sessions as SessionRow[] | null)?.filter((s) => s.status === "closed") ?? [];

  return (
    <main className="min-h-screen bg-paper">
      <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-navy/60">ERCİYES LIVE</p>
          <h1 className="text-xl font-bold text-navy">Yönetici Paneli</h1>
        </div>
        <form action={signOut}>
          <button className="text-sm font-medium text-gray-500 hover:text-bordo">Çıkış Yap</button>
        </form>
      </header>

      <div className="mx-auto max-w-3xl px-6 py-8">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-navy">Yeni Oturum Oluştur</h2>
          <form action={createSession} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              name="title"
              required
              placeholder="Örn. İntravenöz Sıvı Tedavisi – 2026"
              className="flex-1 rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
            />
            <button
              type="submit"
              className="rounded-lg bg-navy px-5 py-2.5 font-semibold text-white transition hover:bg-navy-light"
            >
              Oturum Oluştur
            </button>
          </form>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold text-navy">Aktif Oturumlar</h2>
          {activeSessions.length === 0 && (
            <p className="text-sm text-gray-400">Henüz aktif oturum yok.</p>
          )}
          <div className="flex flex-col gap-2">
            {activeSessions.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        </section>

        {closedSessions.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-lg font-bold text-navy/60">Kapatılmış Oturumlar</h2>
            <div className="flex flex-col gap-2">
              {closedSessions.map((s) => (
                <SessionCard key={s.id} session={s} muted />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function SessionCard({ session, muted }: { session: SessionRow; muted?: boolean }) {
  return (
    <Link
      href={`/admin/${session.id}`}
      className={`flex items-center justify-between rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-sm transition hover:border-navy ${
        muted ? "opacity-60" : ""
      }`}
    >
      <div>
        <p className="font-semibold text-navy">{session.title}</p>
        <p className="text-xs text-gray-400">
          Kod: <span className="font-mono font-bold">{session.code}</span> ·{" "}
          {new Date(session.created_at).toLocaleString("tr-TR")}
        </p>
      </div>
      <span
        className={`rounded-full px-3 py-1 text-xs font-semibold ${
          session.status === "active" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
        }`}
      >
        {session.status === "active" ? "Aktif" : "Kapalı"}
      </span>
    </Link>
  );
}

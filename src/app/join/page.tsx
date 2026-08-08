"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function JoinPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleaned = code.trim();
    if (cleaned.length !== 6 || !/^\d{6}$/.test(cleaned)) {
      setError("Lütfen 6 haneli oturum kodunu girin.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc("get_session_by_code", {
      p_code: cleaned,
    });
    setLoading(false);

    if (rpcError || !data || data.length === 0) {
      setError("Bu kodla aktif bir oturum bulunamadı. Kodu kontrol edin.");
      return;
    }
    router.push(`/s/${data[0].id}`);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold tracking-widest text-navy/60">ERCİYES LIVE</p>
      <h1 className="mt-2 text-2xl font-bold text-navy">Oturuma Katıl</h1>
      <p className="mt-1 text-sm text-gray-500">
        Eğitmeninizin verdiği 6 haneli oturum kodunu girin.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 flex w-full max-w-xs flex-col gap-3">
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          className="rounded-xl border-2 border-navy/20 px-4 py-4 text-center text-3xl font-bold tracking-[0.35em] text-navy outline-none focus:border-navy"
        />
        {error && <p className="text-sm font-medium text-bordo">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="mt-1 rounded-xl bg-navy px-6 py-4 text-lg font-semibold text-white shadow-sm transition hover:bg-navy-light disabled:opacity-60"
        >
          {loading ? "Bağlanıyor…" : "Katıl"}
        </button>
      </form>
    </main>
  );
}

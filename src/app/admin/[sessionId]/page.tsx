import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/actions";
import type { QuestionRow, SessionRow } from "@/lib/types";
import SessionControlPanel from "@/components/SessionControlPanel";

export const dynamic = "force-dynamic";

export default async function AdminSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createClient();

  const { data: session } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) notFound();

  const { data: questions } = await supabase
    .from("questions")
    .select("*")
    .eq("session_id", sessionId)
    .order("order_index", { ascending: true });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const joinUrl = `${appUrl}/join/${(session as SessionRow).code}`;

  return (
    <main className="min-h-screen bg-paper">
      <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
        <div>
          <Link href="/admin" className="text-xs font-semibold tracking-widest text-navy/60 hover:underline">
            ← ERCİYES LIVE / Oturumlar
          </Link>
          <h1 className="text-xl font-bold text-navy">{(session as SessionRow).title}</h1>
        </div>
        <form action={signOut}>
          <button className="text-sm font-medium text-gray-500 hover:text-bordo">Çıkış Yap</button>
        </form>
      </header>

      <SessionControlPanel
        session={session as SessionRow}
        initialQuestions={(questions as QuestionRow[]) ?? []}
        joinUrl={joinUrl}
        presentUrl={`${appUrl}/present/${(session as SessionRow).id}`}
      />
    </main>
  );
}

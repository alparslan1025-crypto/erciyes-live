"use client";

import { useEffect, useState, useCallback, use } from "react";
import { createClient } from "@/lib/supabase/client";
import type { PublicActiveQuestion, SessionRow } from "@/lib/types";
import {
  getDeviceId,
  hasAnsweredLocally,
  markAnsweredLocally,
  getSavedName,
  saveName,
} from "@/lib/deviceId";
import ParticipantAnswerForm from "@/components/ParticipantAnswerForm";

type ViewState =
  | "loading"
  | "waiting"
  | "question"
  | "answered"
  | "question_closed"
  | "closed"
  | "error";

export default function ParticipantSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  const supabase = createClient();

  const [session, setSession] = useState<SessionRow | null>(null);
  const [question, setQuestion] = useState<PublicActiveQuestion | null>(null);
  const [state, setState] = useState<ViewState>("loading");
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadActiveQuestion = useCallback(
    async (currentSession: SessionRow | null) => {
      if (!currentSession || currentSession.status === "closed") {
        setState("closed");
        setQuestion(null);
        return;
      }
      const { data } = await supabase.rpc("get_session_question", {
        p_session_id: sessionId,
      });
      if (data && data.length > 0) {
        const q: PublicActiveQuestion = data[0];
        setQuestion(q);
        if (q.status !== "active") {
          setState("question_closed");
        } else {
          setState(hasAnsweredLocally(q.id) ? "answered" : "question");
        }
      } else {
        setQuestion(null);
        setState("waiting");
      }
    },
    [sessionId, supabase]
  );

  useEffect(() => {
    setName(getSavedName());

    let cancelled = false;

    async function init() {
      const { data: s, error } = await supabase
        .from("sessions")
        .select("id, title, code, status, active_question_id, created_by, created_at, updated_at")
        .eq("id", sessionId)
        .maybeSingle();

      if (cancelled) return;
      if (error || !s) {
        setState("error");
        setErrorMsg("Oturum bulunamadı.");
        return;
      }
      setSession(s as SessionRow);
      await loadActiveQuestion(s as SessionRow);
    }
    init();

    const channel = supabase
      .channel(`session-${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "sessions",
          filter: `id=eq.${sessionId}`,
        },
        async (payload) => {
          const updated = payload.new as SessionRow;
          setSession(updated);
          await loadActiveQuestion(updated);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Not: Katılımcı (anon) tarafı RLS gereği "questions"/"answers" tablolarına doğrudan
  // realtime abone olamaz (bkz. SQL migration'daki RLS notu). Bu yüzden yönetici her
  // durum değişikliğinde (yayınla/kapat/sonuç göster/sonraki soru) "sessions.updated_at"
  // alanını da günceller; yukarıdaki sessions kanalı bunu yakalayıp soruyu RPC ile
  // yeniden çeker. Aktif soru cevap toplarken kapanırsa bu, katılımcının sayfasını
  // en geç birkaç saniye içinde "Cevap süresi kapandı" durumuna günceller.

  async function handleAnswer(value: string) {
    if (!question) return;
    setSubmitting(true);
    setErrorMsg(null);

    if (name.trim()) saveName(name.trim());

    const { data, error } = await supabase.rpc("submit_answer", {
      p_question_id: question.id,
      p_device_id: getDeviceId(),
      p_answer_value: value,
      p_participant_name: name.trim() || null,
    });

    setSubmitting(false);

    if (error || !data || data.length === 0) {
      setErrorMsg("Cevap gönderilemedi, lütfen tekrar deneyin.");
      return;
    }

    const result = data[0];
    if (!result.ok) {
      if (result.message?.includes("zaten")) {
        markAnsweredLocally(question.id);
        setState("answered");
      } else {
        setState("question_closed");
      }
      setErrorMsg(result.message);
      return;
    }

    markAnsweredLocally(question.id);
    setState("answered");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-paper px-6 py-10 text-center">
      <div>
        <p className="text-xs font-semibold tracking-widest text-navy/60">ERCİYES LIVE</p>
        {session && <h1 className="mt-1 text-lg font-bold text-navy">{session.title}</h1>}
      </div>

      {state === "loading" && <p className="text-gray-500">Yükleniyor…</p>}

      {state === "closed" && (
        <div className="rounded-2xl bg-white px-8 py-10 shadow-sm">
          <p className="text-xl font-semibold text-navy">Bu oturum sona ermiştir.</p>
          <p className="mt-2 text-sm text-gray-500">Katılımınız için teşekkürler.</p>
        </div>
      )}

      {state === "error" && (
        <div className="rounded-2xl bg-white px-8 py-10 shadow-sm">
          <p className="text-lg font-semibold text-bordo">{errorMsg}</p>
        </div>
      )}

      {state === "waiting" && (
        <div className="w-full max-w-sm rounded-2xl bg-white px-8 py-14 shadow-sm">
          <div className="mx-auto mb-4 h-3 w-3 animate-pulse rounded-full bg-bordo" />
          <p className="text-xl font-semibold text-navy">Yeni soru bekleniyor…</p>
        </div>
      )}

      {state === "question_closed" && question && (
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-xl font-bold leading-snug text-navy">{question.question_text}</p>
          <div className="mt-6 rounded-xl bg-navy/5 px-6 py-8">
            <p className="text-lg font-semibold text-navy">Cevap süresi kapandı.</p>
            <p className="mt-1 text-sm text-gray-500">
              Sonuçlar sunum ekranından paylaşılacaktır.
            </p>
          </div>
        </div>
      )}

      {(state === "question" || state === "answered") && question && (
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-xl font-bold leading-snug text-navy">{question.question_text}</p>

          <div className="mt-6">
            {state === "question" ? (
              <>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="İsminiz (opsiyonel)"
                  className="mb-4 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 outline-none focus:border-navy"
                />
                <ParticipantAnswerForm
                  question={question}
                  onSubmit={handleAnswer}
                  submitting={submitting}
                />
              </>
            ) : (
              <div className="rounded-xl bg-navy/5 px-6 py-8">
                <p className="text-lg font-semibold text-navy">✓ Cevabınız alındı.</p>
                <p className="mt-1 text-sm text-gray-500">Sonuçlar ekranda paylaşılacaktır.</p>
              </div>
            )}
          </div>
          {errorMsg && state === "answered" && (
            <p className="mt-3 text-xs text-gray-400">{errorMsg}</p>
          )}
        </div>
      )}
    </main>
  );
}

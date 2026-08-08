"use client";

import { useCallback, useEffect, useMemo, useState, use } from "react";
import { createClient } from "@/lib/supabase/client";
import type { PublicActiveQuestion, PublicResultRow, SessionRow } from "@/lib/types";
import { fixedOptionsFor } from "@/lib/types";
import QRCodeBox from "@/components/QRCodeBox";
import ResultsChart, { buildResultItems } from "@/components/ResultsChart";
import { TextAnswerCards, WordCloud } from "@/components/TextAnswers";

export default function PresentationPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  const supabase = useMemo(() => createClient(), []);

  const [session, setSession] = useState<SessionRow | null>(null);
  const [question, setQuestion] = useState<PublicActiveQuestion | null>(null);
  const [results, setResults] = useState<PublicResultRow[]>([]);
  const [answerCount, setAnswerCount] = useState(0);
  const [textAnswers, setTextAnswers] = useState<string[]>([]);
  const [appUrl, setAppUrl] = useState("");

  useEffect(() => {
    setAppUrl(window.location.origin);
  }, []);

  const refreshQuestion = useCallback(async () => {
    const { data: s } = await supabase
      .from("sessions")
      .select("id, title, code, status, active_question_id, created_by, created_at, updated_at")
      .eq("id", sessionId)
      .maybeSingle();
    if (!s) return;
    setSession(s as SessionRow);

    const { data: q } = await supabase.rpc("get_session_question", {
      p_session_id: sessionId,
    });
    if (q && q.length > 0) {
      setQuestion(q[0]);
    } else {
      setQuestion(null);
      setResults([]);
      setAnswerCount(0);
    }
  }, [sessionId, supabase]);

  const refreshResults = useCallback(
    async (questionId: string) => {
      const { data } = await supabase.rpc("get_public_results", { p_question_id: questionId });
      if (data) {
        setResults(data as PublicResultRow[]);
        const total = data[0]?.total ?? 0;
        setAnswerCount(Number(total));

        if (data[0]?.show_results && data[0]?.question_type) {
          const qt = data[0].question_type as string;
          if (qt === "short_text" || qt === "single_word") {
            const { data: texts } = await supabase.rpc("get_text_answers", {
              p_question_id: questionId,
            });
            setTextAnswers(texts ? texts.map((t: { answer_value: string }) => t.answer_value) : []);
          }
        }
      }
    },
    [supabase]
  );

  const refreshCountOnly = useCallback(
    async (questionId: string) => {
      const { data } = await supabase.rpc("get_answer_count", { p_question_id: questionId });
      if (typeof data === "number") setAnswerCount(data);
    },
    [supabase]
  );

  // İlk yükleme + oturum değişikliklerini dinle
  useEffect(() => {
    refreshQuestion();

    const channel = supabase
      .channel(`present-session-${sessionId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` },
        () => refreshQuestion()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, refreshQuestion, supabase]);

  // Soru değiştiğinde sonuçları çek + sonuçlar gösterilmeden önce sayaç için yoklama yap
  useEffect(() => {
    if (!question) return;
    refreshResults(question.id);

    const showing = results[0]?.show_results;
    if (showing) return;

    const interval = setInterval(() => {
      refreshCountOnly(question.id);
    }, 1500);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

  const showResults = results[0]?.show_results ?? false;
  const showCorrect = results[0]?.show_correct ?? false;
  const correctAnswer = results[0]?.correct_answer ?? null;

  const resultItems = useMemo(() => {
    if (!question || !showResults) return [];
    const rows = results
      .filter((r) => r.answer_value !== null)
      .map((r) => ({ answer_value: r.answer_value as string, cnt: r.cnt }));
    const total = results[0]?.total ?? 0;
    return buildResultItems(question.type, question.options, rows, total);
  }, [question, results, showResults]);

  const isTextType = question?.type === "short_text" || question?.type === "single_word";
  const joinUrl = session ? `${appUrl}/join/${session.code}` : "";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-navy px-10 py-10 text-white">
      <div className="absolute left-8 top-8 text-left">
        <p className="text-sm font-semibold tracking-widest text-white/50">ERCİYES LIVE</p>
        {session && <p className="text-lg font-bold">{session.title}</p>}
      </div>

      {!question && session && (
        <div className="flex flex-col items-center gap-6 text-center">
          <h1 className="text-4xl font-bold sm:text-5xl">Telefonunuzla QR Kodu Okutun</h1>
          <QRCodeBox url={joinUrl} size={340} showDownload={false} />
          <p className="text-2xl">
            veya <span className="font-mono font-bold tracking-widest">{appUrl.replace(/^https?:\/\//, "")}/join</span>{" "}
            adresinden oturum kodunu girin:
          </p>
          <p className="font-mono text-7xl font-extrabold tracking-[0.2em]">{session.code}</p>
          <p className="mt-4 animate-pulse text-lg text-white/70">Yeni soru bekleniyor…</p>
        </div>
      )}

      {question && (
        <div className="flex w-full max-w-4xl flex-col items-center gap-8 text-center">
          <h1 className="text-3xl font-bold leading-snug sm:text-5xl">{question.question_text}</h1>

          {!showResults && (
            <>
              <div className="flex flex-col items-center gap-4">
                {!isTextType && (
                  <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                    {(fixedOptionsFor(question.type) ?? question.options ?? []).map((opt, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border-2 border-white/25 px-6 py-5 text-left text-xl font-semibold"
                      >
                        {question.type === "multiple_choice" && (
                          <span className="mr-2 text-white/60">{String.fromCharCode(65 + idx)})</span>
                        )}
                        {opt}
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-2 rounded-full bg-white/10 px-6 py-3 text-2xl font-bold">
                  {answerCount} kişi cevapladı
                </div>
              </div>
            </>
          )}

          {showResults && (
            <div className="w-full animate-fadein rounded-2xl bg-white p-8 text-navy shadow-2xl">
              {isTextType ? (
                question.type === "single_word" ? (
                  <WordCloud answers={textAnswers} />
                ) : (
                  <TextAnswerCards answers={textAnswers} />
                )
              ) : (
                <ResultsChart
                  items={resultItems}
                  correctValue={showCorrect ? correctAnswer : null}
                  layout={question.type === "multiple_choice" ? "vertical" : "horizontal"}
                />
              )}
              <p className="mt-4 text-sm font-semibold text-gray-400">
                Toplam {answerCount} katılımcı cevapladı
                {showCorrect && correctAnswer !== null && " · Doğru cevap bordo renkle vurgulanmıştır"}
              </p>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

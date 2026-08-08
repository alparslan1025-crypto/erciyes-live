"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AnswerRow, QuestionRow, SessionRow } from "@/lib/types";
import { QUESTION_TYPE_LABELS } from "@/lib/types";
import {
  closeActiveQuestion,
  closeSession,
  deleteQuestion,
  getQuestion,
  getQuestionAnswers,
  nextQuestion,
  publishQuestion,
  reopenSession,
  reorderQuestion,
  setShowCorrect,
  setShowResults,
} from "@/lib/actions";
import QuestionForm from "@/components/QuestionForm";
import QRCodeBox from "@/components/QRCodeBox";
import ResultsChart, { buildResultItems } from "@/components/ResultsChart";
import { TextAnswerCards, WordCloud } from "@/components/TextAnswers";

export default function SessionControlPanel({
  session,
  initialQuestions,
  joinUrl,
  presentUrl,
}: {
  session: SessionRow;
  initialQuestions: QuestionRow[];
  joinUrl: string;
  presentUrl: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [sessionState, setSessionState] = useState<SessionRow>(session);
  const [questions, setQuestions] = useState<QuestionRow[]>(initialQuestions);
  const [activeAnswers, setActiveAnswers] = useState<AnswerRow[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionRow | null>(null);
  const [, startTransition] = useTransition();

  const activeQuestion = useMemo(
    () => questions.find((q) => q.id === sessionState.active_question_id) ?? null,
    [questions, sessionState.active_question_id]
  );

  // Soru listesi realtime senkronizasyonu
  useEffect(() => {
    const channel = supabase
      .channel(`admin-questions-${session.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "questions", filter: `session_id=eq.${session.id}` },
        (payload) => {
          setQuestions((prev) => {
            if (payload.eventType === "DELETE") {
              return prev.filter((q) => q.id !== (payload.old as QuestionRow).id);
            }
            const row = payload.new as QuestionRow;
            const exists = prev.some((q) => q.id === row.id);
            const next = exists ? prev.map((q) => (q.id === row.id ? row : q)) : [...prev, row];
            return next.sort((a, b) => a.order_index - b.order_index);
          });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session.id, supabase]);

  // Oturum satırı realtime senkronizasyonu
  useEffect(() => {
    const channel = supabase
      .channel(`admin-session-${session.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${session.id}` },
        (payload) => setSessionState(payload.new as SessionRow)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session.id, supabase]);

  // Aktif sorunun cevapları: ilk yükleme (server action) + canlı ekleme (realtime)
  // + yedek olarak periyodik yenileme (realtime herhangi bir nedenle çalışmazsa
  // sonuçların yine de birkaç saniye içinde görünmesini garanti eder).
  useEffect(() => {
    if (!activeQuestion) {
      setActiveAnswers([]);
      return;
    }
    let cancelled = false;
    const qId = activeQuestion.id;

    async function refresh() {
      try {
        const [answersData, questionData] = await Promise.all([
          getQuestionAnswers(qId),
          getQuestion(qId),
        ]);
        if (cancelled) return;
        setActiveAnswers((answersData as AnswerRow[]) ?? []);
        // "show_results"/"show_correct" bayrakları realtime ile gecikebileceği için
        // (bkz. cevap sayısı sorununda yaşanan aynı sınıf gecikme), bu soruyu da
        // periyodik olarak tazeleyip local state'i garanti güncel tutuyoruz.
        if (questionData) {
          setQuestions((prev) =>
            prev.map((q) => (q.id === qId ? (questionData as QuestionRow) : q))
          );
        }
      } catch {
        // sessizce yut; bir sonraki periyodik denemede tekrar dener
      }
    }
    refresh();
    const interval = setInterval(refresh, 3000);

    const channel = supabase
      .channel(`admin-answers-${qId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "answers", filter: `question_id=eq.${qId}` },
        (payload) => {
          setActiveAnswers((prev) =>
            prev.some((a) => a.id === (payload.new as AnswerRow).id)
              ? prev
              : [...prev, payload.new as AnswerRow]
          );
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
    // Bilinçli olarak sadece activeQuestion?.id'ye bağımlı: activeQuestion nesnesinin
    // diğer alanları (show_results vb.) değiştiğinde bu effect'in yeniden çalışıp
    // cevapları gereksiz yere yeniden çekmesini istemiyoruz.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuestion?.id, supabase]);

  const sortedQuestions = useMemo(
    () => [...questions].sort((a, b) => a.order_index - b.order_index),
    [questions]
  );

  const isTextType = activeQuestion?.type === "short_text" || activeQuestion?.type === "single_word";

  const resultItems = useMemo(() => {
    if (!activeQuestion || isTextType) return [];
    const counts = new Map<string, number>();
    for (const a of activeAnswers) counts.set(a.answer_value, (counts.get(a.answer_value) ?? 0) + 1);
    const rows = Array.from(counts.entries()).map(([answer_value, cnt]) => ({ answer_value, cnt }));
    return buildResultItems(activeQuestion.type, activeQuestion.options, rows, activeAnswers.length);
  }, [activeQuestion, activeAnswers, isTextType]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      {/* Katılım bilgisi */}
      <section className="flex flex-col items-start gap-6 rounded-2xl bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-5">
          <QRCodeBox url={joinUrl} size={110} showDownload />
          <div>
            <p className="text-sm text-gray-500">Katılım kodu</p>
            <p className="font-mono text-3xl font-bold tracking-widest text-navy">{sessionState.code}</p>
            <p className="mt-1 break-all text-xs text-gray-400">{joinUrl}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <a
            href={presentUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg bg-bordo px-5 py-2.5 text-center font-semibold text-white transition hover:bg-bordo-dark"
          >
            🖥 Sunum Modunu Aç
          </a>
          <a
            href={`/api/export/${session.id}`}
            className="text-sm font-medium text-navy underline underline-offset-2"
          >
            Sonuçları CSV indir
          </a>
          {sessionState.status === "active" ? (
            <button
              onClick={() => startTransition(() => closeSession(session.id))}
              className="text-sm font-medium text-gray-400 hover:text-bordo"
            >
              Oturumu Kapat
            </button>
          ) : (
            <button
              onClick={() => startTransition(() => reopenSession(session.id))}
              className="text-sm font-medium text-gray-400 hover:text-navy"
            >
              Oturumu Yeniden Aç
            </button>
          )}
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Soru listesi */}
        <section className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy">Sorular</h2>
            <button
              onClick={() => {
                setEditingQuestion(null);
                setShowCreateForm((v) => !v);
              }}
              className="text-sm font-semibold text-navy underline underline-offset-2"
            >
              {showCreateForm ? "Kapat" : "+ Yeni Soru"}
            </button>
          </div>

          {(showCreateForm || editingQuestion) && (
            <div className="mt-3 rounded-2xl bg-white p-5 shadow-sm">
              <QuestionForm
                sessionId={session.id}
                existing={editingQuestion ?? undefined}
                onDone={() => {
                  setShowCreateForm(false);
                  setEditingQuestion(null);
                }}
              />
            </div>
          )}

          <div className="mt-3 flex flex-col gap-2">
            {sortedQuestions.length === 0 && (
              <p className="text-sm text-gray-400">Henüz soru eklenmedi.</p>
            )}
            {sortedQuestions.map((q, idx) => (
              <div
                key={q.id}
                className={`rounded-xl border bg-white p-4 shadow-sm ${
                  q.id === sessionState.active_question_id ? "border-bordo ring-1 ring-bordo" : "border-gray-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                      {QUESTION_TYPE_LABELS[q.type]}
                    </span>
                    <p className="font-medium text-navy">{q.question_text}</p>
                  </div>
                  <StatusBadge status={q.status} isCurrent={q.id === sessionState.active_question_id} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <button
                    disabled={idx === 0}
                    onClick={() => startTransition(() => reorderQuestion(q.id, session.id, "up"))}
                    className="rounded border border-gray-200 px-2 py-1 text-gray-500 disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    disabled={idx === sortedQuestions.length - 1}
                    onClick={() => startTransition(() => reorderQuestion(q.id, session.id, "down"))}
                    className="rounded border border-gray-200 px-2 py-1 text-gray-500 disabled:opacity-30"
                  >
                    ↓
                  </button>

                  {q.id !== sessionState.active_question_id && (
                    <button
                      onClick={() => {
                        setShowCreateForm(false);
                        setEditingQuestion(q);
                      }}
                      className="rounded border border-gray-200 px-3 py-1 text-navy hover:border-navy"
                    >
                      Düzenle
                    </button>
                  )}
                  {q.id !== sessionState.active_question_id && (
                    <button
                      onClick={() => {
                        if (confirm("Bu soruyu silmek istediğinize emin misiniz?")) {
                          startTransition(() => deleteQuestion(q.id, session.id));
                        }
                      }}
                      className="rounded border border-gray-200 px-3 py-1 text-gray-400 hover:border-bordo hover:text-bordo"
                    >
                      Sil
                    </button>
                  )}

                  {q.id !== sessionState.active_question_id && (
                    <button
                      onClick={() => startTransition(() => publishQuestion(q.id, session.id))}
                      className="ml-auto rounded-lg bg-navy px-4 py-1.5 font-semibold text-white hover:bg-navy-light"
                    >
                      Soruyu Yayınla
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Aktif soru kontrol paneli */}
        <section className="lg:col-span-3">
          <h2 className="text-lg font-bold text-navy">Şu An Ekranda</h2>

          {!activeQuestion && (
            <div className="mt-3 rounded-2xl bg-white p-8 text-center shadow-sm">
              <p className="text-gray-500">
                Şu an yayında bir soru yok. Soldaki listeden bir soru seçip{" "}
                <span className="font-semibold text-navy">&quot;Soruyu Yayınla&quot;</span> butonuna basın.
              </p>
            </div>
          )}

          {activeQuestion && (
            <div className="mt-3 rounded-2xl bg-white p-6 shadow-sm">
              <p className="text-xl font-bold text-navy">{activeQuestion.question_text}</p>

              <div className="mt-3 flex items-center gap-3">
                <span className="rounded-full bg-navy/10 px-3 py-1 text-sm font-semibold text-navy">
                  {activeAnswers.length} kişi cevapladı
                </span>
                <StatusBadge status={activeQuestion.status} isCurrent />
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {activeQuestion.status === "active" ? (
                  <ActionButton
                    label="Cevapları Kapat"
                    onClick={() => closeActiveQuestion(activeQuestion.id, session.id)}
                  />
                ) : (
                  <ActionButton
                    label="Yeniden Cevaba Aç"
                    variant="ghost"
                    onClick={() => publishQuestion(activeQuestion.id, session.id)}
                  />
                )}

                {!activeQuestion.show_results ? (
                  <ActionButton
                    label="Sonuçları Göster"
                    variant="bordo"
                    onClick={() => setShowResults(activeQuestion.id, session.id, true)}
                  />
                ) : (
                  <ActionButton
                    label="Sonuçları Gizle"
                    variant="ghost"
                    onClick={() => setShowResults(activeQuestion.id, session.id, false)}
                  />
                )}

                {activeQuestion.correct_answer &&
                  (!activeQuestion.show_correct ? (
                    <ActionButton
                      label="Doğru Cevabı Göster"
                      variant="bordo"
                      disabled={!activeQuestion.show_results}
                      title={
                        !activeQuestion.show_results
                          ? "Önce \"Sonuçları Göster\"e basmalısınız"
                          : undefined
                      }
                      onClick={() => setShowCorrect(activeQuestion.id, session.id, true)}
                    />
                  ) : (
                    <ActionButton
                      label="Doğru Cevabı Gizle"
                      variant="ghost"
                      onClick={() => setShowCorrect(activeQuestion.id, session.id, false)}
                    />
                  ))}

                <ActionButton
                  label="Sonraki Soru →"
                  variant="navy"
                  onClick={() => nextQuestion(session.id, activeQuestion.id)}
                />
              </div>

              <div className="mt-6 border-t border-gray-100 pt-5">
                <p className="mb-2 text-sm font-semibold text-gray-400">
                  Canlı Sonuçlar (yalnızca sizde görünür — &quot;Sonuçları Göster&quot;e basana kadar
                  katılımcılar/sunum ekranı bunu göremez)
                </p>
                {isTextType ? (
                  activeQuestion.type === "single_word" ? (
                    <WordCloud answers={activeAnswers.map((a) => a.answer_value)} />
                  ) : (
                    <TextAnswerCards answers={activeAnswers.map((a) => a.answer_value)} />
                  )
                ) : (
                  <ResultsChart
                    items={resultItems}
                    correctValue={activeQuestion.show_correct ? activeQuestion.correct_answer : null}
                    layout={activeQuestion.type === "multiple_choice" ? "vertical" : "horizontal"}
                  />
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatusBadge({ status, isCurrent }: { status: QuestionRow["status"]; isCurrent: boolean }) {
  if (isCurrent && status === "active") {
    return (
      <span className="whitespace-nowrap rounded-full bg-bordo/10 px-3 py-1 text-xs font-bold text-bordo">
        ● YAYINDA
      </span>
    );
  }
  const labels: Record<QuestionRow["status"], string> = {
    draft: "Taslak",
    active: "Aktif",
    closed: "Kapandı",
  };
  const colors: Record<QuestionRow["status"], string> = {
    draft: "bg-gray-100 text-gray-500",
    active: "bg-green-100 text-green-700",
    closed: "bg-gray-100 text-gray-400",
  };
  return (
    <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${colors[status]}`}>
      {labels[status]}
    </span>
  );
}

function ActionButton({
  label,
  onClick,
  variant = "navy",
  disabled,
  title,
}: {
  label: string;
  onClick: () => void;
  variant?: "navy" | "bordo" | "ghost";
  disabled?: boolean;
  title?: string;
}) {
  const classes = {
    navy: "bg-navy text-white hover:bg-navy-light",
    bordo: "bg-bordo text-white hover:bg-bordo-dark",
    ghost: "border-2 border-navy/20 text-navy hover:border-navy",
  }[variant];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${classes}`}
    >
      {label}
    </button>
  );
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { QuestionType } from "@/lib/types";

function randomSixDigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// ══════════════════════════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════════════════════════

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") || "");
  const password = String(formData.get("password") || "");
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    redirect(`/admin/login?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ══════════════════════════════════════════════════════════════════════════
// OTURUMLAR (SESSIONS)
// ══════════════════════════════════════════════════════════════════════════

export async function createSession(formData: FormData) {
  const title = String(formData.get("title") || "").trim();
  if (!title) throw new Error("Oturum başlığı boş olamaz.");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // benzersiz 6 haneli kod üret (çakışma ihtimaline karşı birkaç kez dener)
  let code = randomSixDigitCode();
  for (let i = 0; i < 5; i++) {
    const { data: existing } = await supabase
      .from("sessions")
      .select("id")
      .eq("code", code)
      .maybeSingle();
    if (!existing) break;
    code = randomSixDigitCode();
  }

  const { data, error } = await supabase
    .from("sessions")
    .insert({ title, code, status: "active", created_by: user?.id ?? null })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  redirect(`/admin/${data.id}`);
}

export async function closeSession(sessionId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("sessions")
    .update({ status: "closed", active_question_id: null })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/${sessionId}`);
  revalidatePath("/admin");
}

export async function reopenSession(sessionId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("sessions")
    .update({ status: "active" })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/${sessionId}`);
  revalidatePath("/admin");
}

// ══════════════════════════════════════════════════════════════════════════
// SORULAR (QUESTIONS)
// ══════════════════════════════════════════════════════════════════════════

export async function createQuestion(input: {
  sessionId: string;
  type: QuestionType;
  questionText: string;
  options: string[] | null;
  correctAnswer: string | null;
}) {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("questions")
    .select("order_index")
    .eq("session_id", input.sessionId)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = existing ? existing.order_index + 1 : 0;

  const { error } = await supabase.from("questions").insert({
    session_id: input.sessionId,
    type: input.type,
    question_text: input.questionText,
    options: input.options,
    correct_answer: input.correctAnswer,
    order_index: nextOrder,
    status: "draft",
    show_results: false,
    show_correct: false,
  });

  if (error) throw new Error(error.message);
  revalidatePath(`/admin/${input.sessionId}`);
}

export async function updateQuestion(input: {
  id: string;
  sessionId: string;
  type: QuestionType;
  questionText: string;
  options: string[] | null;
  correctAnswer: string | null;
}) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("questions")
    .update({
      type: input.type,
      question_text: input.questionText,
      options: input.options,
      correct_answer: input.correctAnswer,
    })
    .eq("id", input.id);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/${input.sessionId}`);
}

export async function deleteQuestion(id: string, sessionId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("questions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/${sessionId}`);
}

export async function reorderQuestion(
  id: string,
  sessionId: string,
  direction: "up" | "down"
) {
  const supabase = await createClient();
  const { data: questions, error } = await supabase
    .from("questions")
    .select("id, order_index")
    .eq("session_id", sessionId)
    .order("order_index", { ascending: true });
  if (error) throw new Error(error.message);

  const idx = questions.findIndex((q) => q.id === id);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (idx === -1 || swapIdx < 0 || swapIdx >= questions.length) return;

  const a = questions[idx];
  const b = questions[swapIdx];

  await supabase.from("questions").update({ order_index: b.order_index }).eq("id", a.id);
  await supabase.from("questions").update({ order_index: a.order_index }).eq("id", b.id);

  revalidatePath(`/admin/${sessionId}`);
}

// ══════════════════════════════════════════════════════════════════════════
// SUNUM AKIŞI KONTROLLERİ
// ══════════════════════════════════════════════════════════════════════════

export async function publishQuestion(questionId: string, sessionId: string) {
  const supabase = await createClient();

  // Aynı oturumda başka aktif soru kalmasın (tek seferde tek soru yayında olur).
  await supabase
    .from("questions")
    .update({ status: "closed" })
    .eq("session_id", sessionId)
    .eq("status", "active");

  const { error: qErr } = await supabase
    .from("questions")
    .update({ status: "active", show_results: false, show_correct: false })
    .eq("id", questionId);
  if (qErr) throw new Error(qErr.message);

  await touchSession(supabase, sessionId, { active_question_id: questionId });

  revalidatePath(`/admin/${sessionId}`);
  revalidatePath(`/present/${sessionId}`);
}

export async function closeActiveQuestion(questionId: string, sessionId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("questions")
    .update({ status: "closed" })
    .eq("id", questionId);
  if (error) throw new Error(error.message);
  await touchSession(supabase, sessionId);
  revalidatePath(`/admin/${sessionId}`);
  revalidatePath(`/present/${sessionId}`);
}

export async function setShowResults(
  questionId: string,
  sessionId: string,
  show: boolean
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("questions")
    .update({ show_results: show })
    .eq("id", questionId);
  if (error) throw new Error(error.message);
  await touchSession(supabase, sessionId);
  revalidatePath(`/admin/${sessionId}`);
  revalidatePath(`/present/${sessionId}`);
}

export async function setShowCorrect(
  questionId: string,
  sessionId: string,
  show: boolean
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("questions")
    .update({ show_correct: show })
    .eq("id", questionId);
  if (error) throw new Error(error.message);
  await touchSession(supabase, sessionId);
  revalidatePath(`/admin/${sessionId}`);
  revalidatePath(`/present/${sessionId}`);
}

export async function nextQuestion(sessionId: string, currentQuestionId: string | null) {
  const supabase = await createClient();
  if (currentQuestionId) {
    await supabase.from("questions").update({ status: "closed" }).eq("id", currentQuestionId);
  }
  await touchSession(supabase, sessionId, { active_question_id: null });
  revalidatePath(`/admin/${sessionId}`);
  revalidatePath(`/present/${sessionId}`);
}

/**
 * Bir sorunun tüm cevaplarını döner (yönetici paneli için, her zaman güncel).
 * Bilinçli olarak server action olarak yazıldı: tarayıcı tarafındaki Supabase
 * istemcisinin oturum çerezini her zaman anında görmesini beklemek yerine,
 * bu her çağrıda garanti olarak "authenticated" bağlamda (cookie'ye bağlı
 * sunucu istemcisi üzerinden) çalışır.
 */
export async function getQuestion(questionId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("questions")
    .select("*")
    .eq("id", questionId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function getQuestionAnswers(questionId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("answers")
    .select("*")
    .eq("question_id", questionId);
  if (error) throw new Error(error.message);
  return data;
}

/**
 * "sessions" satırını günceller (varsa ek alanlarla birlikte) ve her zaman
 * updated_at'i bugüne çeker. Anon katılımcı/sunum ekranları "questions"/"answers"
 * tablolarını doğrudan dinleyemediği için (bkz. RLS notu, migration dosyası),
 * bu satır onlar için tek "bir şey değişti" realtime sinyalidir.
 */
async function touchSession(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sessionId: string,
  extra: Record<string, unknown> = {}
) {
  const { error } = await supabase
    .from("sessions")
    .update({ ...extra, updated_at: new Date().toISOString() })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { AnswerRow, QuestionRow, SessionRow } from "@/lib/types";
import { labelForFixedValue } from "@/lib/types";

function csvEscape(value: string): string {
  if (/[",\n;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { data: session } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 404 });
  }

  const { data: questions } = await supabase
    .from("questions")
    .select("*")
    .eq("session_id", sessionId)
    .order("order_index", { ascending: true });

  const { data: answers } = await supabase
    .from("answers")
    .select("*")
    .eq("session_id", sessionId);

  const qList = (questions as QuestionRow[]) ?? [];
  const aList = (answers as AnswerRow[]) ?? [];

  const rows: string[] = [];
  rows.push(
    [
      "Soru Sırası",
      "Soru Tipi",
      "Soru Metni",
      "Doğru Cevap",
      "Katılımcı Adı",
      "Verilen Cevap",
      "Cevap Zamanı",
    ]
      .map(csvEscape)
      .join(",")
  );

  for (const q of qList) {
    const qAnswers = aList.filter((a) => a.question_id === q.id);
    const correctLabel = q.correct_answer
      ? formatAnswerLabel(q, q.correct_answer)
      : "";

    if (qAnswers.length === 0) {
      rows.push(
        [
          String(q.order_index + 1),
          q.type,
          q.question_text,
          correctLabel,
          "",
          "(cevap yok)",
          "",
        ]
          .map(csvEscape)
          .join(",")
      );
      continue;
    }

    for (const a of qAnswers) {
      rows.push(
        [
          String(q.order_index + 1),
          q.type,
          q.question_text,
          correctLabel,
          a.participant_name ?? "",
          formatAnswerLabel(q, a.answer_value),
          new Date(a.created_at).toLocaleString("tr-TR"),
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  }

  // Özet istatistik bölümü
  rows.push("");
  rows.push("ÖZET");
  rows.push(["Oturum", (session as SessionRow).title].map(csvEscape).join(","));
  rows.push(["Toplam Soru", String(qList.length)].map(csvEscape).join(","));
  rows.push(["Toplam Cevap", String(aList.length)].map(csvEscape).join(","));

  const csvContent = "﻿" + rows.join("\n"); // BOM: Excel'de Türkçe karakterler doğru görünsün

  return new NextResponse(csvContent, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="erciyes-live-${sessionId}.csv"`,
    },
  });
}

function formatAnswerLabel(q: QuestionRow, value: string): string {
  if (q.type === "multiple_choice" && q.options) {
    const idx = Number(value);
    if (!Number.isNaN(idx) && q.options[idx] !== undefined) {
      return `${String.fromCharCode(65 + idx)}) ${q.options[idx]}`;
    }
    return value;
  }
  if (q.type === "yes_no" || q.type === "true_false") {
    return labelForFixedValue(q.type, value);
  }
  return value;
}

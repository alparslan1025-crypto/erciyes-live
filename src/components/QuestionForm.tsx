"use client";

import { useState, useTransition } from "react";
import { createQuestion, updateQuestion } from "@/lib/actions";
import { QUESTION_TYPE_LABELS, type QuestionRow, type QuestionType } from "@/lib/types";

const TYPES: QuestionType[] = [
  "multiple_choice",
  "yes_no",
  "true_false",
  "likert",
  "short_text",
  "single_word",
];

export default function QuestionForm({
  sessionId,
  existing,
  onDone,
}: {
  sessionId: string;
  existing?: QuestionRow;
  onDone?: () => void;
}) {
  const [type, setType] = useState<QuestionType>(existing?.type ?? "multiple_choice");
  const [text, setText] = useState(existing?.question_text ?? "");
  const [options, setOptions] = useState<string[]>(
    existing?.options && existing.options.length > 0 ? existing.options : ["", ""]
  );
  const [correctIndex, setCorrectIndex] = useState<string>(
    existing?.type === "multiple_choice" ? existing?.correct_answer ?? "" : ""
  );
  const [correctYesNo, setCorrectYesNo] = useState<string>(
    existing?.type === "yes_no" ? existing?.correct_answer ?? "" : ""
  );
  const [correctTrueFalse, setCorrectTrueFalse] = useState<string>(
    existing?.type === "true_false" ? existing?.correct_answer ?? "" : ""
  );
  const [correctLikert, setCorrectLikert] = useState<string>(
    existing?.type === "likert" ? existing?.correct_answer ?? "" : ""
  );
  const [correctText, setCorrectText] = useState<string>(
    existing?.type === "short_text" || existing?.type === "single_word"
      ? existing?.correct_answer ?? ""
      : ""
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function updateOption(idx: number, value: string) {
    setOptions((prev) => prev.map((o, i) => (i === idx ? value : o)));
  }
  function addOption() {
    setOptions((prev) => (prev.length < 6 ? [...prev, ""] : prev));
  }
  function removeOption(idx: number) {
    setOptions((prev) => (prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev));
    if (correctIndex === String(idx)) setCorrectIndex("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!text.trim()) {
      setError("Soru metni boş olamaz.");
      return;
    }

    let finalOptions: string[] | null = null;
    let finalCorrect: string | null = null;

    if (type === "multiple_choice") {
      const cleaned = options.map((o) => o.trim()).filter(Boolean);
      if (cleaned.length < 2) {
        setError("Çoktan seçmeli sorularda en az 2 seçenek girmelisiniz.");
        return;
      }
      finalOptions = cleaned;
      finalCorrect = correctIndex !== "" ? correctIndex : null;
    } else if (type === "yes_no") {
      finalCorrect = correctYesNo || null;
    } else if (type === "true_false") {
      finalCorrect = correctTrueFalse || null;
    } else if (type === "likert") {
      finalCorrect = correctLikert || null;
    } else {
      finalCorrect = correctText.trim() || null;
    }

    startTransition(async () => {
      try {
        if (existing) {
          await updateQuestion({
            id: existing.id,
            sessionId,
            type,
            questionText: text.trim(),
            options: finalOptions,
            correctAnswer: finalCorrect,
          });
        } else {
          await createQuestion({
            sessionId,
            type,
            questionText: text.trim(),
            options: finalOptions,
            correctAnswer: finalCorrect,
          });
          setText("");
          setOptions(["", ""]);
          setCorrectIndex("");
        }
        onDone?.();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Bir hata oluştu.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className="mb-1 block text-sm font-medium text-navy">Soru Tipi</label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as QuestionType)}
          className="w-full rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
        >
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {QUESTION_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-navy">Soru Metni</label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          required
          className="w-full rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
          placeholder="Sorunuzu yazın…"
        />
      </div>

      {type === "multiple_choice" && (
        <div>
          <label className="mb-1 block text-sm font-medium text-navy">
            Seçenekler (2–6) — doğru cevabı işaretleyebilirsiniz
          </label>
          <div className="flex flex-col gap-2">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correct"
                  checked={correctIndex === String(idx)}
                  onChange={() => setCorrectIndex(String(idx))}
                  title="Doğru cevap olarak işaretle"
                  className="h-4 w-4 accent-bordo"
                />
                <span className="w-6 text-sm font-bold text-navy">
                  {String.fromCharCode(65 + idx)}
                </span>
                <input
                  value={opt}
                  onChange={(e) => updateOption(idx, e.target.value)}
                  className="flex-1 rounded-lg border-2 border-navy/15 px-3 py-2 outline-none focus:border-navy"
                  placeholder={`Seçenek ${idx + 1}`}
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeOption(idx)}
                    className="px-2 text-gray-400 hover:text-bordo"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
          {options.length < 6 && (
            <button
              type="button"
              onClick={addOption}
              className="mt-2 text-sm font-medium text-navy underline underline-offset-2"
            >
              + Seçenek ekle
            </button>
          )}
        </div>
      )}

      {type === "yes_no" && (
        <div>
          <label className="mb-1 block text-sm font-medium text-navy">
            Doğru cevap (opsiyonel)
          </label>
          <select
            value={correctYesNo}
            onChange={(e) => setCorrectYesNo(e.target.value)}
            className="w-full rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
          >
            <option value="">— İşaretleme —</option>
            <option value="evet">Evet</option>
            <option value="hayir">Hayır</option>
          </select>
        </div>
      )}

      {type === "true_false" && (
        <div>
          <label className="mb-1 block text-sm font-medium text-navy">
            Doğru cevap (opsiyonel)
          </label>
          <select
            value={correctTrueFalse}
            onChange={(e) => setCorrectTrueFalse(e.target.value)}
            className="w-full rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
          >
            <option value="">— İşaretleme —</option>
            <option value="dogru">Doğru</option>
            <option value="yanlis">Yanlış</option>
          </select>
        </div>
      )}

      {type === "likert" && (
        <div>
          <label className="mb-1 block text-sm font-medium text-navy">
            Beklenen değer (opsiyonel, 1–5)
          </label>
          <select
            value={correctLikert}
            onChange={(e) => setCorrectLikert(e.target.value)}
            className="w-full rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
          >
            <option value="">— İşaretleme —</option>
            {["1", "2", "3", "4", "5"].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
      )}

      {(type === "short_text" || type === "single_word") && (
        <div>
          <label className="mb-1 block text-sm font-medium text-navy">
            Beklenen cevap (opsiyonel, referans amaçlı — otomatik kontrol edilmez)
          </label>
          <input
            value={correctText}
            onChange={(e) => setCorrectText(e.target.value)}
            className="w-full rounded-lg border-2 border-navy/15 px-3 py-2.5 outline-none focus:border-navy"
          />
        </div>
      )}

      {error && <p className="text-sm font-medium text-bordo">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-lg bg-navy px-5 py-2.5 font-semibold text-white transition hover:bg-navy-light disabled:opacity-60"
      >
        {pending ? "Kaydediliyor…" : existing ? "Soruyu Güncelle" : "Soruyu Ekle"}
      </button>
    </form>
  );
}

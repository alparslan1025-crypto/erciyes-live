"use client";

import { useState } from "react";
import type { PublicActiveQuestion } from "@/lib/types";
import { fixedOptionsFor, valueForFixedOption } from "@/lib/types";

export default function ParticipantAnswerForm({
  question,
  onSubmit,
  submitting,
}: {
  question: PublicActiveQuestion;
  onSubmit: (value: string) => void;
  submitting: boolean;
}) {
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const fixedOptions = fixedOptionsFor(question.type);
  const isFreeText = question.type === "short_text" || question.type === "single_word";

  if (isFreeText) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onSubmit(text.trim());
        }}
        className="flex w-full flex-col gap-3"
      >
        <input
          autoFocus
          maxLength={question.type === "single_word" ? 40 : 240}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            question.type === "single_word" ? "Tek kelime yazın…" : "Cevabınızı yazın…"
          }
          className="rounded-xl border-2 border-navy/20 px-4 py-4 text-lg text-navy outline-none focus:border-navy"
        />
        <button
          type="submit"
          disabled={submitting || !text.trim()}
          className="rounded-xl bg-navy px-6 py-4 text-lg font-semibold text-white shadow-sm transition hover:bg-navy-light disabled:opacity-50"
        >
          {submitting ? "Gönderiliyor…" : "Cevabı Gönder"}
        </button>
      </form>
    );
  }

  const options: string[] =
    fixedOptions ?? question.options ?? [];

  return (
    <div className="flex w-full flex-col gap-3">
      {options.map((opt, idx) => {
        const value =
          question.type === "multiple_choice" ? String(idx) : valueForFixedOption(question.type, opt);
        const isSelected = selected === value;
        return (
          <button
            key={idx}
            type="button"
            disabled={submitting}
            onClick={() => {
              setSelected(value);
              onSubmit(value);
            }}
            className={`rounded-xl border-2 px-5 py-4 text-left text-lg font-medium transition disabled:opacity-50 ${
              isSelected
                ? "border-navy bg-navy text-white"
                : "border-navy/20 text-navy hover:border-navy hover:bg-navy/5"
            }`}
          >
            <span className="mr-2 font-bold">
              {question.type === "multiple_choice" ? String.fromCharCode(65 + idx) + ")" : ""}
            </span>
            {opt}
          </button>
        );
      })}
    </div>
  );
}

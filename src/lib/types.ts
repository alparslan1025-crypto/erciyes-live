export type QuestionType =
  | "multiple_choice"
  | "yes_no"
  | "true_false"
  | "likert"
  | "short_text"
  | "single_word";

export type QuestionStatus = "draft" | "active" | "closed";
export type SessionStatus = "active" | "closed";

export interface SessionRow {
  id: string;
  title: string;
  code: string;
  status: SessionStatus;
  active_question_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionRow {
  id: string;
  session_id: string;
  type: QuestionType;
  question_text: string;
  options: string[] | null;
  correct_answer: string | null;
  order_index: number;
  status: QuestionStatus;
  show_results: boolean;
  show_correct: boolean;
  created_at: string;
}

export interface AnswerRow {
  id: string;
  question_id: string;
  session_id: string;
  device_id: string;
  participant_name: string | null;
  answer_value: string;
  created_at: string;
}

export interface PublicActiveQuestion {
  id: string;
  session_id: string;
  type: QuestionType;
  question_text: string;
  options: string[] | null;
  order_index: number;
  status: QuestionStatus;
}

export interface PublicResultRow {
  answer_value: string | null;
  cnt: number;
  total: number;
  show_results: boolean;
  show_correct: boolean;
  correct_answer: string | null;
  question_type: QuestionType;
  options: string[] | null;
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: "Çoktan Seçmeli",
  yes_no: "Evet / Hayır",
  true_false: "Doğru / Yanlış",
  likert: "1–5 Likert Ölçeği",
  short_text: "Kısa Serbest Metin",
  single_word: "Tek Kelimelik Cevap",
};

/** Bir soru tipi için sabit seçenekleri döner (varsa). Çoktan seçmelide options alanı kullanılır. */
export function fixedOptionsFor(type: QuestionType): string[] | null {
  switch (type) {
    case "yes_no":
      return ["Evet", "Hayır"];
    case "true_false":
      return ["Doğru", "Yanlış"];
    case "likert":
      return ["1", "2", "3", "4", "5"];
    default:
      return null;
  }
}

/** Bir cevap değeri, sabit tipli sorularda backend'e gönderilecek normalize edilmiş değere çevrilir. */
export function valueForFixedOption(type: QuestionType, label: string): string {
  if (type === "yes_no") return label === "Evet" ? "evet" : "hayir";
  if (type === "true_false") return label === "Doğru" ? "dogru" : "yanlis";
  return label;
}

export function labelForFixedValue(type: QuestionType, value: string): string {
  if (type === "yes_no") return value === "evet" ? "Evet" : "Hayır";
  if (type === "true_false") return value === "dogru" ? "Doğru" : "Yanlış";
  return value;
}

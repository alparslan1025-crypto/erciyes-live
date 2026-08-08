"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ResponsiveContainer,
  LabelList,
} from "recharts";
import type { QuestionType } from "@/lib/types";

export interface ResultItem {
  value: string;
  label: string;
  count: number;
  percent: number;
}

const NAVY = "#0B2A5B";
const BORDO = "#7A1F2B";

export function buildResultItems(
  type: QuestionType,
  options: string[] | null,
  rows: { answer_value: string; cnt: number }[],
  total: number
): ResultItem[] {
  let labels: { value: string; label: string }[] = [];

  if (type === "multiple_choice" && options) {
    labels = options.map((opt, idx) => ({ value: String(idx), label: `${String.fromCharCode(65 + idx)}) ${opt}` }));
  } else if (type === "yes_no") {
    labels = [
      { value: "evet", label: "Evet" },
      { value: "hayir", label: "Hayır" },
    ];
  } else if (type === "true_false") {
    labels = [
      { value: "dogru", label: "Doğru" },
      { value: "yanlis", label: "Yanlış" },
    ];
  } else if (type === "likert") {
    labels = ["1", "2", "3", "4", "5"].map((v) => ({ value: v, label: v }));
  }

  return labels.map((l) => {
    const row = rows.find((r) => r.answer_value === l.value);
    const count = row ? Number(row.cnt) : 0;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;
    return { value: l.value, label: l.label, count, percent };
  });
}

export default function ResultsChart({
  items,
  correctValue,
  layout = "horizontal",
}: {
  items: ResultItem[];
  correctValue?: string | null;
  layout?: "horizontal" | "vertical";
}) {
  const data = items.map((it) => ({
    ...it,
    display: `%${it.percent}`,
    label: correctValue && it.value === correctValue ? `✓ ${it.label} (Doğru Cevap)` : it.label,
  }));
  const hasCorrectHighlight = Boolean(correctValue && items.some((it) => it.value === correctValue));

  if (layout === "vertical") {
    return (
      <div>
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={data} layout="vertical" margin={{ left: 24, right: 24 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `%${v}`} />
            <YAxis type="category" dataKey="label" width={220} tick={{ fontSize: 14 }} />
            <Tooltip formatter={(v: number, n, p) => [`${p.payload.count} kişi (%${p.payload.percent})`, "Cevap"]} />
            <Bar dataKey="percent" radius={[0, 6, 6, 0]} isAnimationActive animationDuration={700}>
              {data.map((d, i) => (
                <Cell key={i} fill={correctValue && d.value === correctValue ? BORDO : NAVY} />
              ))}
              <LabelList dataKey="display" position="right" style={{ fontWeight: 600, fill: "#17242B" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        {hasCorrectHighlight && (
          <p className="mt-1 text-center text-xs font-semibold text-bordo">
            ✓ Bordo renkli çubuk ve &quot;(Doğru Cevap)&quot; etiketi doğru seçeneği gösterir
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={data} margin={{ top: 24 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 13 }} />
          <YAxis domain={[0, 100]} tickFormatter={(v) => `%${v}`} />
          <Tooltip formatter={(v: number, n, p) => [`${p.payload.count} kişi (%${p.payload.percent})`, "Cevap"]} />
          <Bar dataKey="percent" radius={[6, 6, 0, 0]} isAnimationActive animationDuration={700}>
            {data.map((d, i) => (
              <Cell key={i} fill={correctValue && d.value === correctValue ? BORDO : NAVY} />
            ))}
            <LabelList dataKey="display" position="top" style={{ fontWeight: 600, fill: "#17242B" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {hasCorrectHighlight && (
        <p className="mt-1 text-center text-xs font-semibold text-bordo">
          ✓ Bordo renkli çubuk ve &quot;(Doğru Cevap)&quot; etiketi doğru seçeneği gösterir
        </p>
      )}
    </div>
  );
}

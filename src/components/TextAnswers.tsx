"use client";

export function TextAnswerCards({ answers }: { answers: string[] }) {
  if (answers.length === 0) {
    return <p className="text-sm text-gray-400">Henüz cevap yok.</p>;
  }
  return (
    <div className="grid max-h-[420px] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
      {answers.map((a, i) => (
        <div
          key={i}
          className="animate-fadein rounded-lg border border-gray-200 bg-white px-4 py-3 text-left text-sm text-navy shadow-sm"
        >
          {a}
        </div>
      ))}
    </div>
  );
}

/** Basit, bağımlılıksız kelime bulutu: sıklığa göre yazı boyutu ölçeklenir. */
export function WordCloud({ answers }: { answers: string[] }) {
  if (answers.length === 0) {
    return <p className="text-sm text-gray-400">Henüz cevap yok.</p>;
  }

  const freq = new Map<string, number>();
  for (const raw of answers) {
    const word = raw.trim().toLocaleLowerCase("tr-TR");
    if (!word) continue;
    freq.set(word, (freq.get(word) || 0) + 1);
  }

  const entries = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
  const maxCount = entries[0]?.[1] ?? 1;
  const minCount = entries[entries.length - 1]?.[1] ?? 1;

  function sizeFor(count: number) {
    if (maxCount === minCount) return 28;
    const ratio = (count - minCount) / (maxCount - minCount);
    return Math.round(16 + ratio * 42); // 16px .. 58px
  }

  const palette = ["#0B2A5B", "#7A1F2B", "#1B3E7A", "#9A2E3B"];

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-8">
      {entries.map(([word, count], i) => (
        <span
          key={word}
          className="animate-fadein font-bold leading-none"
          style={{
            fontSize: `${sizeFor(count)}px`,
            color: palette[i % palette.length],
          }}
          title={`${count} kez`}
        >
          {word}
        </span>
      ))}
    </div>
  );
}

"use client";

import clsx from "clsx";
import { useState } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import { loadTts } from "@/hooks/use-tts";
import type { WeakPhoneme, WeakWord } from "@/lib/scoring/summary";

interface WeakWordsCardProps {
  words: WeakWord[];
  phonemes: WeakPhoneme[];
  voiceId: string;
}

export function WeakWordsCard({ words, phonemes, voiceId }: WeakWordsCardProps) {
  const [loadingWord, setLoadingWord] = useState<string | null>(null);

  async function play(word: string) {
    setLoadingWord(word);
    try {
      const audio = await loadTts(word, voiceId);
      await new Audio(audio.url).play();
    } catch {
      // Không phát được thì bỏ qua, người dùng có thể bấm lại.
    } finally {
      setLoadingWord(null);
    }
  }

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="weak-title">
      <CardHeader id="weak-title" title="Từ & âm hay sai" />
      {words.length === 0 ? (
        <p className="text-sm text-ink-soft">Không có từ nào bị sai rõ rệt. Tuyệt vời!</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {words.map((item) => {
            const severe = item.lowestScore < 40 || item.issue === "bị bỏ sót";
            return (
              <li
                key={item.word}
                className={clsx("flex items-center justify-between gap-3 rounded-[14px] px-3 py-2.5", severe ? "bg-peach-50" : "bg-butter-50")}
              >
                <div className="flex min-w-0 flex-col">
                  <span className="text-[15px] font-extrabold" lang="en">
                    {item.word}
                    {item.count > 1 && <span className="ml-1.5 text-xs font-bold text-ink-muted">×{item.count}</span>}
                  </span>
                  <span className="text-xs text-ink-soft">
                    {item.phonemes && `${item.phonemes} · `}
                    {item.issue}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => play(item.word)}
                  aria-label={`Nghe phát âm từ ${item.word}`}
                  className={clsx(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    severe ? "bg-peach-100 text-peach-800" : "bg-butter-100 text-butter-800",
                  )}
                >
                  {loadingWord === item.word ? <Spinner className="size-4" /> : <Icon name="play" size={14} strokeWidth={2.4} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {phonemes.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {phonemes.map((p, i) => (
            <Badge key={p.phoneme} tone={i === 0 ? "peach" : "butter"}>
              Âm /{p.phoneme}/ · {p.count} lần
            </Badge>
          ))}
        </div>
      )}
    </Card>
  );
}

"use client";

import clsx from "clsx";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { useWordAudio, WORD_SPEEDS } from "@/hooks/use-word-audio";
import type { WeakPhoneme, WeakWord } from "@/lib/scoring/summary";

interface WeakWordsCardProps {
  words: WeakWord[];
  phonemes: WeakPhoneme[];
  voiceId: string;
}

export function WeakWordsCard({ words, phonemes, voiceId }: WeakWordsCardProps) {
  const { play } = useWordAudio(voiceId);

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
                <div className="flex shrink-0 gap-1.5">
                  {WORD_SPEEDS.map((speed) => (
                    <button
                      key={speed.rate}
                      type="button"
                      onClick={() => play(item.word, speed.rate)}
                      aria-label={`${speed.label} từ ${item.word}`}
                      title={speed.label}
                      className={clsx(
                        "flex size-10 items-center justify-center rounded-xl",
                        severe ? "bg-peach-100 text-peach-800" : "bg-butter-100 text-butter-800",
                      )}
                    >
                      <Icon name={speed.icon} size={18} strokeWidth={2.2} />
                    </button>
                  ))}
                </div>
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

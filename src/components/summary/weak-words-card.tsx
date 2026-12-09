"use client";

import clsx from "clsx";
import { useState } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { SaveWordButton } from "@/components/words/save-word-button";
import { useWordAudio, WORD_SPEEDS } from "@/hooks/use-word-audio";
import { useSavedWords } from "@/store/saved-words-store";
import type { WeakPhoneme, WeakWord } from "@/lib/scoring/summary";

interface WeakWordsCardProps {
  words: WeakWord[];
  phonemes: WeakPhoneme[];
  voiceId: string;
}

/** Số từ hiện sẵn; nhiều hơn thì có nút xem tất cả */
const COLLAPSED_COUNT = 6;

export function WeakWordsCard({
  words,
  phonemes,
  voiceId,
}: WeakWordsCardProps) {
  const { play } = useWordAudio(voiceId);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? words : words.slice(0, COLLAPSED_COUNT);
  const { isSaved, save } = useSavedWords();
  const allSaved =
    words.length > 0 && words.every((item) => isSaved(item.word));
  const saveAll = () =>
    save(
      words
        .filter((item) => !isSaved(item.word))
        .map((item) => ({ word: item.word, context: item.sentence, voiceId })),
    );

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="weak-title">
      <CardHeader
        id="weak-title"
        title="Từ & âm hay sai"
        action={
          words.length > 0 && (
            <button
              type="button"
              onClick={saveAll}
              disabled={allSaved}
              className="flex h-9 items-center gap-1.5 rounded-xl px-2 text-[13px] font-bold text-lavender-800 hover:bg-lavender-50 disabled:text-ink-muted disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-lavender-600"
            >
              <Icon
                name="bookmark"
                size={16}
                strokeWidth={2.2}
                fill={allSaved ? "currentColor" : "none"}
              />
              {allSaved ? "Đã lưu hết" : "Lưu tất cả"}
            </button>
          )
        }
      />
      {words.length === 0 ? (
        <p className="text-sm text-ink-soft">
          Không có từ nào bị sai rõ rệt. Tuyệt vời!
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((item) => {
            const severe = item.wrong;
            return (
              <li
                key={item.word}
                className={clsx(
                  "flex items-center justify-between gap-3 rounded-[14px] px-3 py-2.5",
                  severe ? "bg-peach-50" : "bg-butter-50",
                )}
              >
                <div className="flex min-w-0 flex-col">
                  <span className="text-[15px] font-extrabold" lang="en">
                    {item.word}
                    {item.count > 1 && (
                      <span className="ml-1.5 text-xs font-bold text-ink-muted">
                        ×{item.count}
                      </span>
                    )}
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
                        severe
                          ? "bg-peach-100 text-peach-800"
                          : "bg-butter-100 text-butter-800",
                      )}
                    >
                      <Icon name={speed.icon} size={18} strokeWidth={2.2} />
                    </button>
                  ))}
                  <SaveWordButton
                    word={item.word}
                    context={item.sentence}
                    voiceId={voiceId}
                    size="sm"
                    className={
                      severe
                        ? "bg-peach-100 text-peach-800"
                        : "bg-butter-100 text-butter-800"
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {words.length > COLLAPSED_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="h-11 self-center rounded-xl px-3 text-[13px] font-bold text-lavender-800 underline underline-offset-4"
        >
          {showAll ? "Thu gọn" : `Xem tất cả ${words.length} từ`}
        </button>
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

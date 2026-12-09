"use client";

import clsx from "clsx";
import { useState, type KeyboardEvent } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { SaveWordButton } from "@/components/words/save-word-button";
import { useWordAudio, WORD_SPEEDS } from "@/hooks/use-word-audio";
import {
  alignWordScores,
  describeWordIssue,
  formatPhonemes,
  wordStatus,
  type WordStatus,
} from "@/lib/scoring/score";
import type { AssessmentResult, WordScore } from "@/lib/types";

interface WordScoreTextProps {
  sentence: string;
  result: AssessmentResult;
  /** Giọng đọc của bài, dùng để phát riêng từ đang xem */
  voiceId: string;
  /** Gọi ngay trước khi phát từ, để dừng tiếng mẫu / bản ghi đang phát */
  onPlayWord?: () => void;
}

const STATUS_CLASS: Record<WordStatus, string> = {
  ok: "text-mint-800",
  unknown: "",
  unclear: "rounded-lg bg-butter-100 px-1.5 py-0.5 text-butter-800",
  wrong:
    "rounded-lg bg-peach-100 px-1.5 py-0.5 text-peach-900 underline decoration-wavy decoration-1 underline-offset-4",
  omitted: "text-ink-faint line-through",
};

const DETAIL_TONE = {
  wrong: { box: "bg-peach-50", title: "text-peach-900" },
  omitted: { box: "bg-peach-50", title: "text-peach-900" },
  unclear: { box: "bg-butter-50", title: "text-butter-800" },
  ok: { box: "bg-mint-100", title: "text-mint-800" },
  unknown: { box: "bg-canvas", title: "text-ink" },
};

const PLAY_TONE: Record<WordStatus, string> = {
  wrong: "bg-peach-100 text-peach-800",
  omitted: "bg-peach-100 text-peach-800",
  unclear: "bg-butter-100 text-butter-800",
  ok: "bg-surface text-mint-800",
  unknown: "bg-surface text-ink",
};

function worstWord(result: AssessmentResult): WordScore | null {
  const candidates = result.words.filter(
    (w) => w.errorType !== "Insertion" && wordStatus(w) !== "ok",
  );
  return candidates.sort((a, b) => a.accuracy - b.accuracy)[0] ?? null;
}

/** Câu gốc tô màu theo điểm từng từ, bấm vào từ để xem chi tiết. */
export function WordScoreText({
  sentence,
  result,
  voiceId,
  onPlayWord,
}: WordScoreTextProps) {
  const tokens = alignWordScores(sentence, result);
  const [selected, setSelected] = useState<WordScore | null>(() =>
    worstWord(result),
  );
  const selectedStatus = selected ? wordStatus(selected) : null;
  const { play: playWord, failedWord } = useWordAudio(voiceId, onPlayWord);

  const choose = (word: WordScore) => (event?: KeyboardEvent) => {
    if (event && event.key !== "Enter" && event.key !== " ") return;
    event?.preventDefault();
    setSelected(word);
    // Bấm vào từ là nghe luôn ở tốc độ thường; nút loa và rùa bên dưới để nghe lại.
    void playWord(word.word, 1);
  };

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="words-title">
      <CardHeader id="words-title" title="Từng từ" />
      <p className="text-xl leading-[1.75] font-bold" lang="en">
        {tokens.map((token, i) => {
          if (!token.isWord || !token.score)
            return <span key={i}>{token.text}</span>;
          const score = token.score;
          const status = wordStatus(score);
          return (
            <span
              key={i}
              role="button"
              tabIndex={0}
              aria-label={`${token.text}: ${score.accuracy} điểm`}
              aria-pressed={selected === score}
              onClick={() => choose(score)()}
              onKeyDown={choose(score)}
              className={clsx(
                "cursor-pointer outline-offset-2 focus-visible:outline-2 focus-visible:outline-lavender-600",
                STATUS_CLASS[status],
                selected === score && "ring-2 ring-ink/70 rounded-lg",
              )}
            >
              {token.text}
            </span>
          );
        })}
      </p>

      {selected && selectedStatus && (
        <div
          className={clsx(
            "flex items-center gap-3 rounded-[14px] px-3.5 py-3",
            DETAIL_TONE[selectedStatus].box,
          )}
          aria-live="polite"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span
              className={clsx(
                "text-[13px] font-extrabold",
                DETAIL_TONE[selectedStatus].title,
              )}
            >
              {selected.word}
              {formatPhonemes(selected, result.phonemeAlphabet) &&
                ` · ${formatPhonemes(selected, result.phonemeAlphabet)}`}{" "}
              · {selected.accuracy} điểm
            </span>
            <span className="text-[13px] leading-snug text-ink-soft">
              {describeWordIssue(selected)}
            </span>
            {failedWord === selected.word && (
              <span className="text-xs font-semibold text-peach-900">
                Chưa phát được từ này. Bấm lại để thử nhé.
              </span>
            )}
          </div>
          <div className="flex shrink-0 gap-1.5">
            {WORD_SPEEDS.map((speed) => (
              <button
                key={speed.rate}
                type="button"
                onClick={() => playWord(selected.word, speed.rate)}
                aria-label={`${speed.label} từ ${selected.word}`}
                title={speed.label}
                className={clsx(
                  "flex size-11 items-center justify-center rounded-xl",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600",
                  PLAY_TONE[selectedStatus],
                )}
              >
                <Icon name={speed.icon} size={18} strokeWidth={2.2} />
              </button>
            ))}
            <SaveWordButton
              word={selected.word}
              context={sentence}
              voiceId={voiceId}
              className={PLAY_TONE[selectedStatus]}
            />
          </div>
        </div>
      )}

      <div
        className="flex flex-wrap gap-3 text-xs text-ink-soft"
        aria-hidden="true"
      >
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-peach-300" />
          Sai
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-butter-300" />
          Chưa rõ
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-2.5 bg-ink-faint" />
          Bỏ sót
        </span>
        <span className="text-ink-muted">
          · Bấm vào từ để nghe và xem chi tiết
        </span>
      </div>
    </Card>
  );
}

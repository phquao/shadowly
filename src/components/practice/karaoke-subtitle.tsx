"use client";

import clsx from "clsx";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { SaveWordButton } from "@/components/words/save-word-button";
import { useIpa, useWordAudio, WORD_SPEEDS } from "@/hooks/use-word-audio";
import { splitPoints } from "@/lib/split/tts-split";
import { tokenize } from "@/lib/text/sentences";
import type { WordTiming } from "@/lib/types";

interface KaraokeSubtitleProps {
  text: string;
  words: WordTiming[];
  currentMs: number;
  /** Đang phát hoặc đang tạm dừng giữa chừng */
  active: boolean;
  hidden: boolean;
  onToggleHidden: () => void;
  /** Giọng đọc của bài, dùng khi bấm vào một từ để nghe riêng từ đó */
  voiceId: string;
  /** Gọi ngay trước khi phát một từ, để dừng tiếng mẫu */
  onWordPlay?: () => void;
  /** Luyện đọc cả bài: chữ nhỏ như mục "Toàn bộ đoạn văn", cuộn bên trong và tự cuộn theo từ đang đọc */
  compact?: boolean;
  /** Có thì hiện nút "Ngắt câu" (chỉ bài "Tạo giọng nói"); nhận vị trí ký tự muốn ngắt. */
  onSplit?: (cut: number) => void;
  /** Gọi khi mở màn chọn chỗ ngắt, để dừng tiếng mẫu. */
  onSplitOpen?: () => void;
}

type WordState = "spoken" | "current" | "upcoming" | "idle";

interface Piece {
  text: string;
  isWord: boolean;
  state: WordState;
}

function activeWordIndex(words: WordTiming[], currentMs: number) {
  let index = -1;
  for (let i = 0; i < words.length; i++) {
    if (words[i].offsetMs <= currentMs) index = i;
    else break;
  }
  return index;
}

/**
 * Chia câu thành từng từ và phần khoảng trắng/dấu câu, kèm trạng thái karaoke.
 * Trạng thái tính theo vị trí ký tự của từ Azure đang đọc, nên vẫn đúng khi Azure
 * tách từ khác với app (ví dụ "eco-friendly").
 */
function buildPieces(
  text: string,
  words: WordTiming[],
  currentMs: number,
  active: boolean,
): Piece[] {
  const tokens = tokenize(text);
  if (!active || words.length === 0)
    return tokens.map((t) => ({
      text: t.text,
      isWord: t.isWord,
      state: "idle",
    }));

  const current = words[activeWordIndex(words, currentMs)];
  const from = current?.textOffset ?? -1;
  const to = current ? current.textOffset + current.length : 0;
  return tokens.map((t) => ({
    text: t.text,
    isWord: t.isWord,
    // Dấu câu và khoảng trắng không được tô nền, chỉ đổi màu theo đã đọc / chưa đọc.
    state:
      t.start >= to
        ? "upcoming"
        : t.start >= from && t.isWord
          ? "current"
          : "spoken",
  }));
}

const STATE_CLASS: Record<WordState, string> = {
  idle: "text-ink",
  spoken: "text-ink",
  // -mx-1 bù lại px-1: nền tô rộng hơn chữ nhưng không đẩy các từ xung quanh.
  current: "-mx-1 bg-lavender-200 px-1 text-ink",
  upcoming: "text-ink-faint",
};

const HEADER_CHIP =
  "inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-lavender-50 px-2.5 text-xs font-bold text-lavender-800";

export function KaraokeSubtitle({
  text,
  words,
  currentMs,
  active,
  hidden,
  onToggleHidden,
  voiceId,
  onWordPlay,
  compact,
  onSplit,
  onSplitOpen,
}: KaraokeSubtitleProps) {
  const pieces = buildPieces(text, words, currentMs, active);
  const [word, setWord] = useState<string | null>(null);
  const { play, failedWord } = useWordAudio(voiceId, onWordPlay);
  const ipa = useIpa(word);

  // Đoạn văn dài cuộn bên trong thẻ: giữ từ đang đọc trong vùng nhìn thấy.
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentPiece = pieces.findIndex((piece) => piece.state === "current");
  useEffect(() => {
    if (!compact || currentPiece < 0) return;
    const container = scrollRef.current;
    const current = container?.querySelector<HTMLElement>("[data-current]");
    if (!container || !current) return;
    const top = current.offsetTop - container.offsetTop;
    if (
      top < container.scrollTop ||
      top + current.offsetHeight >
        container.scrollTop + container.clientHeight - 28
    ) {
      container.scrollTo({ top: Math.max(0, top - 28), behavior: "smooth" });
    }
  }, [compact, currentPiece]);

  const tapWord = (tapped: string) => (event?: KeyboardEvent) => {
    if (event && event.key !== "Enter" && event.key !== " ") return;
    event?.preventDefault();
    setWord(tapped);
    void play(tapped, 1);
  };
  const points = useMemo(
    () => (onSplit ? splitPoints(text) : []),
    [onSplit, text],
  );
  const [splitting, setSplitting] = useState(false);

  if (splitting && onSplit) {
    return (
      <SplitPicker
        text={text}
        points={points}
        onCancel={() => setSplitting(false)}
        onConfirm={onSplit}
      />
    );
  }

  return (
    <Card
      padding="lg"
      className="flex flex-col gap-[18px]"
      aria-labelledby="subtitle-title"
    >
      <CardHeader
        id="subtitle-title"
        title="Phụ đề"
        action={
          <div className="flex gap-2">
            {points.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSplitOpen?.();
                  setSplitting(true);
                }}
                className={HEADER_CHIP}
              >
                <Icon name="scissors" size={14} strokeWidth={2.2} />
                Ngắt câu
              </button>
            )}
            <button
              type="button"
              onClick={onToggleHidden}
              aria-pressed={hidden}
              className={HEADER_CHIP}
            >
              <Icon
                name={hidden ? "eye" : "eye-off"}
                size={14}
                strokeWidth={2.2}
              />
              {hidden ? "Hiện phụ đề" : "Ẩn phụ đề"}
            </button>
          </div>
        }
      />
      {hidden ? (
        <div className="flex flex-col gap-2.5 py-1" aria-label="Phụ đề đang ẩn">
          <div className="h-4 w-11/12 rounded-full bg-track" />
          <div className="h-4 w-2/3 rounded-full bg-track" />
          <p className="pt-1 text-sm text-ink-soft">
            Phụ đề đang ẩn, hãy nghe thật kỹ rồi nói theo.
          </p>
        </div>
      ) : (
        <>
          <div
            ref={scrollRef}
            tabIndex={compact ? 0 : undefined}
            aria-label={compact ? "Đoạn văn, cuộn để xem thêm" : undefined}
            className={clsx(
              compact &&
                "relative max-h-[38dvh] overflow-y-auto rounded-xl pr-1.5",
            )}
          >
            <p
              className={
                compact
                  ? "text-[15px] leading-[1.9] font-semibold"
                  : "text-2xl leading-normal font-bold"
              }
              lang="en"
            >
              {pieces.map((piece, i) =>
                piece.isWord ? (
                  <span
                    key={i}
                    role="button"
                    tabIndex={0}
                    aria-label={`Nghe từ ${piece.text}`}
                    aria-pressed={word === piece.text}
                    data-current={piece.state === "current" ? "" : undefined}
                    onClick={() => tapWord(piece.text)()}
                    onKeyDown={tapWord(piece.text)}
                    className={clsx(
                      "cursor-pointer rounded-lg transition-colors outline-offset-2",
                      "focus-visible:outline-2 focus-visible:outline-lavender-600",
                      STATE_CLASS[piece.state],
                      word === piece.text &&
                        piece.state !== "current" &&
                        "underline decoration-lavender-400 decoration-2 underline-offset-4",
                    )}
                  >
                    {piece.text}
                  </span>
                ) : (
                  <span
                    key={i}
                    className={clsx(
                      "transition-colors",
                      STATE_CLASS[piece.state],
                    )}
                  >
                    {piece.text}
                  </span>
                ),
              )}
            </p>
          </div>
          {word ? (
            <div
              className="flex items-center gap-3 rounded-[14px] bg-lavender-50 px-3.5 py-2.5"
              aria-live="polite"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  className="text-[15px] font-extrabold text-lavender-800"
                  lang="en"
                >
                  {word}
                  {ipa && (
                    <span className="ml-2 font-semibold text-ink-soft">
                      /{ipa}/
                    </span>
                  )}
                </span>
                {ipa === null && (
                  <span className="text-xs text-ink-soft">
                    Chưa có phiên âm cho từ này.
                  </span>
                )}
                {failedWord === word && (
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
                    onClick={() => play(word, speed.rate)}
                    aria-label={`${speed.label} từ ${word}`}
                    title={speed.label}
                    className="flex size-11 items-center justify-center rounded-xl bg-lavender-100 text-lavender-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600"
                  >
                    <Icon name={speed.icon} size={18} strokeWidth={2.2} />
                  </button>
                ))}
                <SaveWordButton word={word} context={text} voiceId={voiceId} />
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              Bấm vào từng từ để nghe và xem phiên âm.
            </p>
          )}
        </>
      )}
    </Card>
  );
}

interface SplitPickerProps {
  text: string;
  points: number[];
  onCancel: () => void;
  onConfirm: (cut: number) => void;
}

/** Chọn chỗ ngắt: mỗi khoảng trống giữa hai từ là một nút. */
function SplitPicker({ text, points, onCancel, onConfirm }: SplitPickerProps) {
  const [cut, setCut] = useState<number | null>(null);
  const bounds = [0, ...points, text.length];

  return (
    <Card
      padding="lg"
      className="flex flex-col gap-[18px] outline-2 -outline-offset-2 outline-lavender-400"
      aria-labelledby="split-title"
    >
      <CardHeader id="split-title" title="Chọn chỗ ngắt câu" />
      <p className="text-2xl leading-[1.9] font-bold" lang="en">
        {bounds.slice(0, -1).map((from, i) => {
          const to = bounds[i + 1];
          const piece = text.slice(from, to).trim();
          return (
            <span key={from}>
              {piece}
              {to < text.length && (
                <button
                  type="button"
                  onClick={() => setCut(to)}
                  aria-pressed={cut === to}
                  aria-label={`Ngắt sau "${piece}"`}
                  className={clsx(
                    "mx-0.5 inline-flex h-9 w-5 items-center justify-center rounded-md align-middle",
                    "focus-visible:outline-2 focus-visible:outline-lavender-600",
                    cut === to ? "bg-lavender-200" : "hover:bg-lavender-50",
                  )}
                >
                  <span
                    aria-hidden
                    className={clsx(
                      "h-6 border-l-2",
                      cut === to
                        ? "border-solid border-lavender-800"
                        : "border-dotted border-ink-faint",
                    )}
                  />
                </button>
              )}
            </span>
          );
        })}
      </p>
      <p className="text-sm text-ink-soft" aria-live="polite">
        {cut === null
          ? "Bấm vào khoảng trống giữa hai từ để ngắt."
          : `Câu đầu: ${text.slice(0, cut).trim().length} ký tự · Câu sau: ${text.slice(cut).trim().length} ký tự`}
      </p>
      <p className="text-[13px] font-semibold text-mint-800">
        Dùng lại giọng đọc đã tạo, không tốn thêm ký tự.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="soft" size="sm" onClick={onCancel}>
          Huỷ
        </Button>
        <Button
          size="sm"
          disabled={cut === null}
          onClick={() => cut !== null && onConfirm(cut)}
        >
          Ngắt câu
        </Button>
      </div>
    </Card>
  );
}

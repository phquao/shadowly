import clsx from "clsx";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import type { WordTiming } from "@/lib/types";

interface KaraokeSubtitleProps {
  text: string;
  words: WordTiming[];
  currentMs: number;
  /** Đang phát hoặc đang tạm dừng giữa chừng */
  active: boolean;
  hidden: boolean;
  onToggleHidden: () => void;
}

type WordState = "spoken" | "current" | "upcoming" | "idle";

interface Segment {
  text: string;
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

/** Cắt câu theo vị trí từng từ Azure trả về, giữ nguyên dấu câu và khoảng trắng. */
function buildSegments(text: string, words: WordTiming[], currentMs: number, active: boolean): Segment[] {
  if (!active || words.length === 0) return [{ text, state: "idle" }];

  const current = activeWordIndex(words, currentMs);
  const stateOf = (i: number): WordState => (i < current ? "spoken" : i === current ? "current" : "upcoming");
  // Khoảng trắng/dấu câu đứng sau từ thứ i: đã đọc khi từ đó đã được đọc tới.
  const gapState = (i: number): WordState => (i >= 0 && i <= current ? "spoken" : "upcoming");
  const segments: Segment[] = [];
  let cursor = 0;

  words.forEach((word, i) => {
    if (word.textOffset > cursor) {
      segments.push({ text: text.slice(cursor, word.textOffset), state: gapState(i - 1) });
    }
    segments.push({ text: text.slice(word.textOffset, word.textOffset + word.length), state: stateOf(i) });
    cursor = word.textOffset + word.length;
  });
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), state: gapState(words.length - 1) });
  }
  return segments;
}

const STATE_CLASS: Record<WordState, string> = {
  idle: "text-ink",
  spoken: "text-ink",
  current: "rounded-lg bg-lavender-200 px-1 text-ink",
  upcoming: "text-ink-faint",
};

export function KaraokeSubtitle({ text, words, currentMs, active, hidden, onToggleHidden }: KaraokeSubtitleProps) {
  const segments = buildSegments(text, words, currentMs, active);

  return (
    <Card padding="lg" className="flex flex-col gap-[18px]" aria-labelledby="subtitle-title">
      <CardHeader
        id="subtitle-title"
        title="Phụ đề"
        action={
          <button
            type="button"
            onClick={onToggleHidden}
            aria-pressed={hidden}
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-lavender-50 px-2.5 text-xs font-bold text-lavender-800"
          >
            <Icon name={hidden ? "eye" : "eye-off"} size={14} strokeWidth={2.2} />
            {hidden ? "Hiện phụ đề" : "Ẩn phụ đề"}
          </button>
        }
      />
      {hidden ? (
        <div className="flex flex-col gap-2.5 py-1" aria-label="Phụ đề đang ẩn">
          <div className="h-4 w-11/12 rounded-full bg-track" />
          <div className="h-4 w-2/3 rounded-full bg-track" />
          <p className="pt-1 text-sm text-ink-soft">Phụ đề đang ẩn, hãy nghe thật kỹ rồi nói theo.</p>
        </div>
      ) : (
        <p className="text-2xl leading-normal font-bold" lang="en">
          {segments.map((segment, i) => (
            <span key={i} className={clsx("transition-colors", STATE_CLASS[segment.state])}>
              {segment.text}
            </span>
          ))}
        </p>
      )}
    </Card>
  );
}

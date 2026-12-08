import type { AudioSegment } from "@/hooks/use-audio-player";
import { tokenize } from "@/lib/text/sentences";
import type { Sentence, WordTiming } from "@/lib/types";

/** Chừa một chút âm trước và sau đoạn cắt để từ đầu, từ cuối không bị cụt. */
const LEAD_MS = 80;
const TAIL_MS = 140;

/**
 * Các vị trí ký tự có thể ngắt một câu: ngay trước mỗi từ (trừ từ đầu),
 * với điều kiện giữa hai từ có khoảng trắng ("UI/UX" không ngắt được).
 */
export function splitPoints(text: string): number[] {
  const tokens = tokenize(text);
  const points: number[] = [];
  let seenWord = false;
  tokens.forEach((token, i) => {
    if (token.isWord) {
      seenWord = true;
      return;
    }
    const lastSpace = token.text.search(/\s(?!.*\s)/);
    const hasWordAfter = tokens.slice(i + 1).some((t) => t.isWord);
    if (seenWord && hasWordAfter && lastSpace >= 0) points.push(token.start + lastSpace + 1);
  });
  return points;
}

type SentenceDraft = Omit<Sentence, "id">;

/**
 * Ngắt một câu của bài "Tạo giọng nói" làm hai tại vị trí `cut` (lấy từ splitPoints).
 * Hai nửa nhớ câu gốc và khoảng ký tự của mình để phát lại đúng đoạn giọng đọc đã tạo.
 */
export function splitTtsSentence(sentence: Sentence, cut: number): [SentenceDraft, SentenceDraft] | null {
  if (!splitPoints(sentence.text).includes(cut)) return null;
  const source = sentence.tts?.text ?? sentence.text;
  const base = sentence.tts?.start ?? 0;

  const part = (from: number, to: number): SentenceDraft => {
    const raw = sentence.text.slice(from, to);
    const start = from + (raw.length - raw.trimStart().length);
    const end = to - (raw.length - raw.trimEnd().length);
    return { text: sentence.text.slice(start, end), tts: { text: source, start: base + start, end: base + end } };
  };
  return [part(0, cut), part(cut, sentence.text.length)];
}

export interface TtsSlice {
  segment: AudioSegment | null;
  words: WordTiming[];
  durationMs: number;
}

/** Đoạn giọng đọc và mốc từng từ của một nửa câu, tính trong audio của câu gốc. */
export function sliceTtsAudio(
  range: NonNullable<Sentence["tts"]>,
  audio: { words: WordTiming[]; durationMs: number },
): TtsSlice {
  const inside = (w: WordTiming) => w.textOffset >= range.start && w.textOffset < range.end;
  const first = audio.words.findIndex(inside);
  if (first < 0) return { segment: null, words: audio.words, durationMs: audio.durationMs };
  let last = first;
  while (last + 1 < audio.words.length && inside(audio.words[last + 1])) last++;

  const previous = audio.words[first - 1];
  const next = audio.words[last + 1];
  const firstWord = audio.words[first];
  const lastWord = audio.words[last];
  const lastEnd = lastWord.offsetMs + lastWord.durationMs;

  const startMs = previous
    ? Math.max(previous.offsetMs + previous.durationMs, firstWord.offsetMs - LEAD_MS)
    : 0;
  const endMs = next ? Math.max(lastEnd, Math.min(next.offsetMs, lastEnd + TAIL_MS)) : audio.durationMs;

  return {
    segment: { startMs, endMs },
    durationMs: endMs - startMs,
    words: audio.words.slice(first, last + 1).map((w) => ({
      ...w,
      offsetMs: w.offsetMs - startMs,
      textOffset: w.textOffset - range.start,
    })),
  };
}

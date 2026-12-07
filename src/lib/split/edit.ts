import type { SplitSentence } from "@/lib/split/types";
import { tokenize } from "@/lib/text/sentences";
import type { WordTiming } from "@/lib/types";

const MIN_SENTENCE_MS = 300;
const PAD_BEFORE_MS = 120;
const PAD_AFTER_MS = 150;

/**
 * Ước lượng thời điểm từng từ khi không có dữ liệu từ AI:
 * chia thời lượng câu theo độ dài chữ của từng từ. Đủ để highlight karaoke chạy gần đúng.
 */
export function estimateWordTimings(text: string, durationMs: number): WordTiming[] {
  const words = tokenize(text).filter((t) => t.isWord);
  // +2 ký tự cho mỗi từ để tính cả khoảng nghỉ ngắn giữa các từ
  const weights = words.map((w) => w.text.length + 2);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  return words.map((word, i) => {
    const offsetMs = (durationMs * acc) / total;
    acc += weights[i];
    return {
      text: word.text,
      offsetMs,
      durationMs: (durationMs * weights[i]) / total,
      textOffset: word.start,
      length: word.text.length,
    };
  });
}

function withEstimatedWords(sentence: SplitSentence): SplitSentence {
  return { ...sentence, words: estimateWordTimings(sentence.text, sentence.endMs - sentence.startMs) };
}

/** Dời mốc thời gian của từng từ khi điểm bắt đầu câu thay đổi. */
function shiftWords(words: WordTiming[], deltaMs: number): WordTiming[] {
  return words.map((w) => ({ ...w, offsetMs: Math.max(0, w.offsetMs + deltaMs) }));
}

/**
 * Nới mỗi câu ra hai đầu một chút để không bị cụt âm đầu/cuối,
 * nhưng không lấn quá điểm giữa khoảng lặng với câu bên cạnh.
 */
export function padSentences(list: SplitSentence[], totalMs: number): SplitSentence[] {
  return list.map((s, k) => {
    const prev = list[k - 1];
    const next = list[k + 1];
    const minStart = prev ? (prev.endMs + s.startMs) / 2 : 0;
    const maxEnd = next ? (s.endMs + next.startMs) / 2 : totalMs;
    const startMs = Math.max(minStart, s.startMs - PAD_BEFORE_MS);
    const endMs = Math.min(maxEnd, s.endMs + PAD_AFTER_MS);
    return { ...s, startMs, endMs, words: shiftWords(s.words, s.startMs - startMs) };
  });
}

export function nudgeBoundary(
  list: SplitSentence[],
  index: number,
  edge: "start" | "end",
  deltaMs: number,
  totalMs: number,
): SplitSentence[] {
  const s = list[index];
  const prev = list[index - 1];
  const next = list[index + 1];
  let updated: SplitSentence;

  if (edge === "start") {
    const startMs = Math.min(Math.max(s.startMs + deltaMs, prev?.endMs ?? 0), s.endMs - MIN_SENTENCE_MS);
    updated = { ...s, startMs, words: shiftWords(s.words, s.startMs - startMs) };
  } else {
    const endMs = Math.max(Math.min(s.endMs + deltaMs, next?.startMs ?? totalMs), s.startMs + MIN_SENTENCE_MS);
    updated = { ...s, endMs };
  }
  if (updated.wordsEstimated) updated = withEstimatedWords(updated);
  // Người học đã chỉnh tay mốc của câu này thì không cần nhắc kiểm tra nữa
  updated.needsReview = false;
  return list.map((item, i) => (i === index ? updated : item));
}

export function mergeWithNext(list: SplitSentence[], index: number): SplitSentence[] {
  const a = list[index];
  const b = list[index + 1];
  if (!b) return list;
  const merged: SplitSentence = {
    text: `${a.text} ${b.text}`,
    startMs: a.startMs,
    endMs: b.endMs,
    wordsEstimated: a.wordsEstimated || b.wordsEstimated,
    words: [
      ...a.words,
      ...b.words.map((w) => ({
        ...w,
        offsetMs: w.offsetMs + (b.startMs - a.startMs),
        textOffset: w.textOffset + a.text.length + 1,
      })),
    ],
  };
  return [...list.slice(0, index), merged.wordsEstimated ? withEstimatedWords(merged) : merged, ...list.slice(index + 2)];
}

/** Câu dài/ngắn bất thường so với số chữ: dễ là cắt lệch, nên gợi ý nghe lại. */
export function sentenceWarnings(list: SplitSentence[]): (string | null)[] {
  const review = "cần kiểm tra: lời đã sửa khác phụ đề gốc";
  if (list.length < 3) return list.map((s) => (s.needsReview ? review : null));
  const rates = list.map((s) => (s.endMs - s.startMs) / Math.max(1, s.text.length));
  const median = [...rates].sort((a, b) => a - b)[Math.floor(rates.length / 2)];
  return rates.map((rate, i) => {
    if (list[i].needsReview) return review;
    if (rate < median * 0.55) return "hơi ngắn so với số chữ, nên nghe lại";
    if (rate > median * 1.8) return "hơi dài, có thể lẫn sang câu khác";
    return null;
  });
}

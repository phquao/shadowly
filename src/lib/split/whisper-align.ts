import { padSentences } from "@/lib/split/edit";
import type { SplitSentence, TimedWord } from "@/lib/split/types";
import { normalizeWord, splitSentences, tokenize } from "@/lib/text/sentences";
import type { WordTiming } from "@/lib/types";

interface RefToken {
  sentence: number;
  text: string;
  norm: string;
  textOffset: number;
  startMs: number | null;
  endMs: number | null;
  /** true: khớp đúng chữ với một từ có mốc thời gian */
  matched?: boolean;
}

/**
 * Ghép các từ Whisper nghe được với văn bản user nhập (thuật toán Levenshtein theo từ).
 * Văn bản user luôn được giữ nguyên, Whisper chỉ cung cấp mốc thời gian.
 */
function alignTokens(ref: RefToken[], hyp: TimedWord[]) {
  const hypNorm = hyp.map((w) => normalizeWord(w.text));
  const R = ref.length;
  const H = hyp.length;
  const cost = new Uint32Array((R + 1) * (H + 1));
  const at = (i: number, j: number) => i * (H + 1) + j;
  for (let i = 0; i <= R; i++) cost[at(i, 0)] = i;
  for (let j = 0; j <= H; j++) cost[at(0, j)] = j;
  for (let i = 1; i <= R; i++) {
    for (let j = 1; j <= H; j++) {
      const sub = cost[at(i - 1, j - 1)] + (ref[i - 1].norm === hypNorm[j - 1] ? 0 : 1);
      cost[at(i, j)] = Math.min(sub, cost[at(i - 1, j)] + 1, cost[at(i, j - 1)] + 1);
    }
  }

  // Lần ngược: khớp hoặc thay thế thì lấy mốc thời gian của từ Whisper
  let i = R;
  let j = H;
  while (i > 0 && j > 0) {
    const sub = cost[at(i - 1, j - 1)] + (ref[i - 1].norm === hypNorm[j - 1] ? 0 : 1);
    if (cost[at(i, j)] === sub) {
      ref[i - 1].startMs = hyp[j - 1].startMs;
      ref[i - 1].endMs = hyp[j - 1].endMs;
      ref[i - 1].matched = ref[i - 1].norm === hypNorm[j - 1];
      i--;
      j--;
    } else if (cost[at(i, j)] === cost[at(i - 1, j)] + 1) {
      i--;
    } else {
      j--;
    }
  }
}

/** Từ nào Whisper không nghe ra thì chia đều khoảng thời gian giữa hai từ đã khớp. */
function fillGaps(ref: RefToken[], totalMs: number) {
  let k = 0;
  while (k < ref.length) {
    if (ref[k].startMs !== null) {
      k++;
      continue;
    }
    let end = k;
    while (end < ref.length && ref[end].startMs === null) end++;
    const from = k > 0 ? ref[k - 1].endMs! : 0;
    const to = end < ref.length ? ref[end].startMs! : totalMs;
    const step = Math.max(0, to - from) / (end - k);
    for (let m = k; m < end; m++) {
      ref[m].startMs = from + step * (m - k);
      ref[m].endMs = from + step * (m - k + 1);
    }
    k = end;
  }
}

function toSentence(text: string, tokens: { textOffset: number; text: string; startMs: number; endMs: number }[]): SplitSentence {
  const startMs = tokens[0].startMs;
  const words: WordTiming[] = tokens.map((t) => ({
    text: t.text,
    offsetMs: t.startMs - startMs,
    durationMs: t.endMs - t.startMs,
    textOffset: t.textOffset,
    length: t.text.length,
  }));
  return { text, startMs, endMs: tokens[tokens.length - 1].endMs, words, wordsEstimated: false };
}

/** Câu có dưới tỉ lệ này số từ khớp đúng chữ thì đánh dấu cần kiểm tra (khi bật flagLowMatch). */
const MIN_MATCH_RATIO = 0.6;

/**
 * Có văn bản: giữ nguyên câu của user, lấy mốc thời gian từ Whisper (hoặc phụ đề YouTube).
 * flagLowMatch: đánh dấu needsReview cho câu khớp kém (vd. người học sửa phụ đề nhiều).
 */
export function alignWithTranscript(
  sentences: string[],
  hyp: TimedWord[],
  totalMs: number,
  { flagLowMatch = false }: { flagLowMatch?: boolean } = {},
): SplitSentence[] {
  const ref: RefToken[] = sentences.flatMap((text, sentence) =>
    tokenize(text)
      .filter((t) => t.isWord)
      .map((t) => ({ sentence, text: t.text, norm: normalizeWord(t.text), textOffset: t.start, startMs: null, endMs: null })),
  );
  alignTokens(ref, hyp);
  fillGaps(ref, totalMs);

  const raw = sentences.map((text, k) => {
    const tokens = ref.filter((t) => t.sentence === k) as (RefToken & { startMs: number; endMs: number })[];
    const sentence = toSentence(text, tokens);
    if (flagLowMatch && tokens.filter((t) => t.matched).length < tokens.length * MIN_MATCH_RATIO) sentence.needsReview = true;
    return sentence;
  });
  return padSentences(raw, totalMs);
}

/** Không có văn bản: dùng luôn chữ Whisper nghe được làm đoạn văn. */
export function sentencesFromWhisper(hyp: TimedWord[], totalMs: number): SplitSentence[] {
  let full = "";
  const ranges: { start: number; end: number; word: TimedWord }[] = [];
  for (const word of hyp) {
    const text = word.text.trim();
    if (!text) continue;
    if (full) full += " ";
    ranges.push({ start: full.length, end: full.length + text.length, word });
    full += text;
  }

  const result: SplitSentence[] = [];
  let cursor = 0;
  for (const sentence of splitSentences(full)) {
    const at = full.indexOf(sentence, cursor);
    if (at < 0) continue;
    const end = at + sentence.length;
    cursor = end;
    const tokens = ranges
      .filter((r) => r.start >= at && r.start < end)
      .map((r) => ({ textOffset: r.start - at, text: full.slice(r.start, r.end), startMs: r.word.startMs, endMs: r.word.endMs }));
    if (tokens.length > 0) result.push(toSentence(sentence, tokens));
  }
  return padSentences(result, totalMs);
}

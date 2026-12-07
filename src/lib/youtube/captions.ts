import type { SplitSentence, TimedWord } from "@/lib/split/types";
import { alignWithTranscript } from "@/lib/split/whisper-align";
import type { CaptionCue } from "@/lib/youtube/types";

/** Một dòng trong ô phụ đề (một câu), kèm mốc thời gian theo phụ đề gốc. */
export interface CaptionLine {
  text: string;
  startMs: number;
  endMs: number;
}

const MAX_LINE_WORDS = 20;
const PAUSE_MS = 700;
const MIN_WORDS_BEFORE_PAUSE = 4;
/** Phụ đề tự động không có thời điểm kết thúc từ: lấy tới từ sau nhưng không quá mức này */
const MAX_WORD_MS = 1200;

/** Dòng ghi công người dịch/soát (phụ đề TED…), không phải lời nói. */
const CREDIT = /^(translator|reviewer|transcriber|subtitles?|captions?)\s*(by)?\s*:/i;

/** Bỏ chú thích âm thanh ([Music], (Laughter), ♪), dấu đổi người nói (-, >>). */
export function cleanCaptionText(text: string): string {
  return text
    .replace(/\[[^\]]*\]|\([^)]*\)|♪|♫/g, " ")
    .replace(/(^|\s)(>>|-{1,2})\s/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Chuyển phụ đề thành danh sách từ có mốc thời gian (để khớp với lời người học sửa). */
export function cuesToWords(cues: CaptionCue[]): TimedWord[] {
  const words: TimedWord[] = [];
  for (const cue of cues) {
    if (CREDIT.test(cue.text.trim())) continue;
    if (cue.words && cue.words.length > 0) {
      for (const w of cue.words) {
        const text = cleanCaptionText(w.text);
        if (text) words.push({ text, startMs: w.startMs, endMs: cue.endMs });
      }
      continue;
    }
    // Phụ đề người làm chỉ có mốc của cả dòng: chia theo độ dài chữ của từng từ
    const parts = cleanCaptionText(cue.text).split(" ").filter(Boolean);
    const weights = parts.map((p) => p.length + 2);
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    const span = Math.max(0, cue.endMs - cue.startMs);
    let acc = 0;
    parts.forEach((text, i) => {
      const startMs = cue.startMs + (span * acc) / total;
      acc += weights[i];
      words.push({ text, startMs, endMs: cue.startMs + (span * acc) / total });
    });
  }
  words.sort((a, b) => a.startMs - b.startMs);
  // Từ của phụ đề tự động kết thúc khi từ sau bắt đầu (các dòng tự động chồng lên nhau)
  for (let i = 0; i < words.length; i++) {
    const next = words[i + 1];
    const end = Math.min(words[i].endMs, next ? next.startMs : words[i].endMs, words[i].startMs + MAX_WORD_MS);
    words[i].endMs = Math.max(words[i].startMs + 80, end);
  }
  return words;
}

const endsSentence = (text: string) => /[.?!…]["'”’)]*$/.test(text) && !/\b(Mr|Mrs|Ms|Dr|St|vs|etc)\.$/i.test(text);

/**
 * Gom từ thành câu: hết câu ở dấu . ? !, hoặc ở chỗ ngừng dài (phụ đề tự động thường thiếu dấu câu),
 * hoặc khi câu đã quá dài.
 */
export function wordsToLines(words: TimedWord[]): CaptionLine[] {
  const lines: CaptionLine[] = [];
  let current: TimedWord[] = [];
  const flush = () => {
    if (current.length === 0) return;
    const text = current.map((w) => w.text).join(" ");
    lines.push({ text: text.charAt(0).toUpperCase() + text.slice(1), startMs: current[0].startMs, endMs: current[current.length - 1].endMs });
    current = [];
  };
  words.forEach((word, i) => {
    current.push(word);
    const next = words[i + 1];
    const pause = next ? next.startMs - word.endMs : 0;
    if (
      (endsSentence(word.text) && current.length >= 2) ||
      (pause >= PAUSE_MS && current.length >= MIN_WORDS_BEFORE_PAUSE) ||
      current.length >= MAX_LINE_WORDS
    ) {
      flush();
    }
  });
  flush();
  return lines;
}

/**
 * Tạo câu luyện từ lời người học đã sửa (mỗi dòng một câu): khớp lại mốc thời gian theo phụ đề gốc.
 * Câu khớp kém được đánh dấu needsReview để sang màn kiểm tra mốc cắt.
 */
export function buildSentences(lines: string[], words: TimedWord[], totalMs: number): SplitSentence[] {
  return alignWithTranscript(lines, words, totalMs, { flagLowMatch: true });
}

/** "00:01:02,500" / "01:02.500" → ms */
function parseTime(value: string): number {
  const [hms, frac = "0"] = value.trim().split(/[,.]/);
  const parts = hms.split(":").map(Number);
  while (parts.length < 3) parts.unshift(0);
  const [h, m, s] = parts;
  return ((h * 60 + m) * 60 + s) * 1000 + Number(frac.padEnd(3, "0").slice(0, 3));
}

/** Đọc phụ đề .srt hoặc .vtt (có mốc thời gian). Trả về mảng rỗng nếu không đúng định dạng. */
export function parseSubtitleFile(text: string): CaptionCue[] {
  const cues: CaptionCue[] = [];
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split("\n");
    const at = lines.findIndex((l) => l.includes("-->"));
    if (at < 0) continue;
    const [from, to] = lines[at].split("-->");
    const body = lines
      .slice(at + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    const startMs = parseTime(from);
    const endMs = parseTime(to.trim().split(/\s+/)[0]);
    if (body && Number.isFinite(startMs) && Number.isFinite(endMs)) cues.push({ startMs, endMs, text: body });
  }
  return cues;
}

export const looksLikeSubtitleFile = (text: string) => /\d{1,2}:\d{2}[,.]\d{1,3}\s*-->/.test(text);

import type { WordTiming } from "@/lib/types";

/** Một câu sau khi cắt từ file audio. Mốc thời gian tính theo cả file. */
export interface SplitSentence {
  text: string;
  startMs: number;
  endMs: number;
  /** offsetMs tính từ startMs của câu, textOffset tính trong text của câu */
  words: WordTiming[];
  /** true: thời điểm từng từ chỉ là ước lượng (cắt theo khoảng lặng) */
  wordsEstimated: boolean;
  /** true: mốc thời gian chưa chắc (văn bản khớp kém với phụ đề gốc), người học nên nghe lại */
  needsReview?: boolean;
}

/** Một từ Whisper nhận dạng được, mốc thời gian tính theo cả file. */
export interface TimedWord {
  text: string;
  startMs: number;
  endMs: number;
}

export type SplitMethod = "silence" | "whisper";

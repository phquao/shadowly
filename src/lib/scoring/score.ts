import { GOOD_SCORE_THRESHOLD, WEAK_SCORE_THRESHOLD } from "@/lib/config/practice";
import { normalizeWord, tokenize } from "@/lib/text/sentences";
import type { AssessmentResult, WordScore } from "@/lib/types";

export type ScoreTone = "good" | "mid" | "bad";

export function scoreTone(score: number): ScoreTone {
  if (score >= GOOD_SCORE_THRESHOLD) return "good";
  if (score >= WEAK_SCORE_THRESHOLD) return "mid";
  return "bad";
}

export function scoreHeadline(score: number): string {
  if (score >= 90) return "Xuất sắc!";
  if (score >= 80) return "Làm tốt lắm!";
  if (score >= 70) return "Khá ổn rồi!";
  if (score >= 50) return "Gần được rồi!";
  return "Cố thêm chút nữa nhé!";
}

export type WordStatus = "ok" | "unclear" | "wrong" | "omitted" | "unknown";

export function wordStatus(word: WordScore): WordStatus {
  if (word.errorType === "Omission") return "omitted";
  if (word.errorType === "Mispronunciation" || word.accuracy < WEAK_SCORE_THRESHOLD) return "wrong";
  if (word.accuracy < GOOD_SCORE_THRESHOLD) return "unclear";
  return "ok";
}

export interface ScoredToken {
  text: string;
  isWord: boolean;
  score: WordScore | null;
}

/**
 * Ghép kết quả chấm từng từ của Azure (chữ thường, không dấu câu) với câu gốc
 * để hiển thị lại đúng chữ hoa và dấu câu.
 */
export function alignWordScores(sentence: string, result: AssessmentResult): ScoredToken[] {
  const assessed = result.words.filter((w) => w.errorType !== "Insertion");
  let cursor = 0;

  return tokenize(sentence).map((token) => {
    if (!token.isWord) return { text: token.text, isWord: false, score: null };

    const target = normalizeWord(token.text);
    for (let i = cursor; i < Math.min(cursor + 3, assessed.length); i++) {
      if (normalizeWord(assessed[i].word) === target) {
        cursor = i + 1;
        return { text: token.text, isWord: true, score: assessed[i] };
      }
    }
    return { text: token.text, isWord: true, score: null };
  });
}

export function formatPhonemes(word: WordScore, alphabet: AssessmentResult["phonemeAlphabet"]): string {
  if (word.phonemes.length === 0) return "";
  const joined = word.phonemes.map((p) => p.phoneme).join(alphabet === "IPA" ? "" : " ");
  return `/${joined}/`;
}

export function weakestPhonemes(word: WordScore, limit = 2) {
  return [...word.phonemes]
    .filter((p) => p.score < WEAK_SCORE_THRESHOLD)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
}

export function describeWordIssue(word: WordScore): string {
  if (word.errorType === "Omission") return "Bị bỏ sót, bạn chưa đọc từ này.";
  const weak = weakestPhonemes(word);
  if (weak.length > 0) {
    return `Âm ${weak.map((p) => `/${p.phoneme}/`).join(", ")} chưa chuẩn.`;
  }
  if (word.accuracy < GOOD_SCORE_THRESHOLD) return "Phát âm chưa thật rõ, thử đọc chậm và rõ hơn.";
  return "Phát âm tốt.";
}

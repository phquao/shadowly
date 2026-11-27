import { WEAK_SCORE_THRESHOLD } from "@/lib/config/practice";
import { formatPhonemes, weakestPhonemes, wordStatus } from "@/lib/scoring/score";
import type { AssessmentResult, PracticeSession, ScoreBreakdown } from "@/lib/types";

export interface WeakWord {
  word: string;
  phonemes: string;
  issue: string;
  count: number;
  lowestScore: number;
}

export interface WeakPhoneme {
  phoneme: string;
  count: number;
}

export interface SessionSummary {
  attempted: number;
  total: number;
  overall: number;
  criteria: ScoreBreakdown;
  weakWords: WeakWord[];
  weakPhonemes: WeakPhoneme[];
  /** Thứ tự các câu dưới ngưỡng gợi ý luyện lại */
  weakSentenceIndexes: number[];
}

const average = (values: number[]) =>
  values.length === 0 ? 0 : Math.round(values.reduce((a, b) => a + b, 0) / values.length);

export function bestResults(session: PracticeSession): AssessmentResult[] {
  return session.sentences
    .map((s) => session.progress[s.id]?.best)
    .filter((r): r is AssessmentResult => Boolean(r));
}

export function summarizeSession(session: PracticeSession, retryThreshold: number): SessionSummary {
  const results = bestResults(session);
  const prosodyScores = results.map((r) => r.scores.prosody).filter((p): p is number => p !== null);

  const weakWords = new Map<string, WeakWord>();
  const weakPhonemes = new Map<string, number>();

  for (const result of results) {
    for (const word of result.words) {
      if (word.errorType === "Insertion") continue;
      const status = wordStatus(word);
      if (status !== "wrong" && status !== "omitted") continue;

      const key = word.word.toLowerCase();
      const weak = weakestPhonemes(word);
      const issue =
        status === "omitted"
          ? "bị bỏ sót"
          : weak.length > 0
            ? `âm ${weak.map((p) => `/${p.phoneme}/`).join(", ")} chưa chuẩn`
            : "phát âm chưa rõ";

      const existing = weakWords.get(key);
      if (existing) {
        existing.count += 1;
        if (word.accuracy < existing.lowestScore) {
          existing.lowestScore = word.accuracy;
          existing.issue = issue;
        }
      } else {
        weakWords.set(key, {
          word: key,
          phonemes: formatPhonemes(word, result.phonemeAlphabet),
          issue,
          count: 1,
          lowestScore: word.accuracy,
        });
      }

      for (const p of word.phonemes) {
        if (p.score < WEAK_SCORE_THRESHOLD) weakPhonemes.set(p.phoneme, (weakPhonemes.get(p.phoneme) ?? 0) + 1);
      }
    }
  }

  return {
    attempted: results.length,
    total: session.sentences.length,
    overall: average(results.map((r) => r.scores.pronunciation)),
    criteria: {
      pronunciation: average(results.map((r) => r.scores.pronunciation)),
      accuracy: average(results.map((r) => r.scores.accuracy)),
      fluency: average(results.map((r) => r.scores.fluency)),
      completeness: average(results.map((r) => r.scores.completeness)),
      prosody: prosodyScores.length > 0 ? average(prosodyScores) : null,
    },
    weakWords: [...weakWords.values()]
      .sort((a, b) => b.count - a.count || a.lowestScore - b.lowestScore)
      .slice(0, 6),
    weakPhonemes: [...weakPhonemes.entries()]
      .map(([phoneme, count]) => ({ phoneme, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4),
    weakSentenceIndexes: session.sentences
      .map((s, index) => ({ index, best: session.progress[s.id]?.best }))
      .filter(({ best }) => !best || best.scores.pronunciation < retryThreshold)
      .map(({ index }) => index),
  };
}

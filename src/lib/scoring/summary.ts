import { WEAK_SCORE_THRESHOLD } from "@/lib/config/practice";
import { formatPhonemes, weakestPhonemes, wordStatus } from "@/lib/scoring/score";
import type { AssessmentResult, PracticeSession, ScoreBreakdown } from "@/lib/types";

export interface WeakWord {
  word: string;
  phonemes: string;
  issue: string;
  count: number;
  lowestScore: number;
  /** false: từ chỉ "chưa rõ" (tô vàng ở màn kết quả), chưa tới mức sai */
  wrong: boolean;
  /** Câu đầu tiên có từ này, để lưu kèm làm ngữ cảnh */
  sentence: string;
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
  return session.sentences.map((s) => session.progress[s.id]?.best).filter((r): r is AssessmentResult => Boolean(r));
}

type ScoredText = { text: string; result: AssessmentResult };

/** Gom từ và âm hay sai từ các lần chấm (mỗi lần kèm câu hoặc đoạn văn đã đọc). */
function collectWeak(pairs: ScoredText[]): Pick<SessionSummary, "weakWords" | "weakPhonemes"> {
  const weakWords = new Map<string, WeakWord>();
  const weakPhonemes = new Map<string, number>();

  for (const { text, result } of pairs) {
    for (const word of result.words) {
      if (word.errorType === "Insertion") continue;
      const status = wordStatus(word);
      // Lấy mọi từ được tô màu ở màn kết quả từng câu: sai, bỏ sót và cả "chưa rõ".
      if (status !== "wrong" && status !== "omitted" && status !== "unclear") continue;
      const wrong = status !== "unclear";

      const key = word.word.toLowerCase();
      const weak = weakestPhonemes(word);
      const issue =
        status === "omitted"
          ? "bị bỏ sót"
          : weak.length > 0
            ? `âm ${weak.map((p) => `/${p.phoneme}/`).join(", ")} chưa chuẩn`
            : wrong
              ? "phát âm chưa rõ"
              : "gần đúng, đọc rõ hơn chút nữa";

      const existing = weakWords.get(key);
      if (existing) {
        existing.count += 1;
        existing.wrong ||= wrong;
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
          wrong,
          sentence: text,
        });
      }

      // Âm hay sai chỉ tính từ những từ sai thật sự.
      if (!wrong) continue;
      for (const p of word.phonemes) {
        if (p.score < WEAK_SCORE_THRESHOLD) weakPhonemes.set(p.phoneme, (weakPhonemes.get(p.phoneme) ?? 0) + 1);
      }
    }
  }

  return {
    // Đủ mọi từ, không cắt bớt: từ sai trước, rồi tới từ chưa rõ; trong mỗi nhóm, từ sai nhiều lần và điểm thấp lên trước.
    weakWords: [...weakWords.values()].sort(
      (a, b) => Number(b.wrong) - Number(a.wrong) || b.count - a.count || a.lowestScore - b.lowestScore,
    ),
    weakPhonemes: [...weakPhonemes.entries()]
      .map(([phoneme, count]) => ({ phoneme, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4),
  };
}

export function summarizeSession(session: PracticeSession, retryThreshold: number): SessionSummary {
  const results = bestResults(session);
  const prosodyScores = results.map((r) => r.scores.prosody).filter((p): p is number => p !== null);
  const pairs = session.sentences
    .map((sentence) => ({
      text: sentence.text,
      result: session.progress[sentence.id]?.best,
    }))
    .filter((pair): pair is ScoredText => Boolean(pair.result));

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
    ...collectWeak(pairs),
    weakSentenceIndexes: session.sentences
      .map((s, index) => ({ index, best: session.progress[s.id]?.best }))
      .filter(({ best }) => !best || best.scores.pronunciation < retryThreshold)
      .map(({ index }) => index),
  };
}

export interface PassageSummary {
  /** Số lần đã đọc cả bài */
  attempts: number;
  overall: number;
  criteria: ScoreBreakdown;
  weakWords: WeakWord[];
  weakPhonemes: WeakPhoneme[];
}

/** Điểm "Luyện đọc cả bài" (lần đọc tốt nhất); null khi chưa đọc lần nào. */
export function summarizePassage(session: PracticeSession): PassageSummary | null {
  const progress = session.passageProgress;
  const best = progress?.best;
  if (!progress || !best) return null;
  const text = session.sentences.map((s) => s.text).join(" ");
  return {
    attempts: progress.attempts,
    overall: best.scores.pronunciation,
    criteria: best.scores,
    ...collectWeak([{ text, result: best }]),
  };
}

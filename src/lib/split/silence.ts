import { estimateWordTimings, padSentences } from "@/lib/split/edit";
import type { SplitSentence } from "@/lib/split/types";

const FRAME_MS = 10;
/** Khoảng lặng ngắn hơn mức này coi như ngắt hơi giữa câu, không xét làm điểm cắt */
const MIN_PAUSE_MS = 150;
const MIN_SENTENCE_MS = 200;

interface CutCandidate {
  startMs: number;
  endMs: number;
  /** true: không phải khoảng lặng thật, chỉ là vị trí ước lượng dùng khi thiếu khoảng lặng */
  synthetic: boolean;
}

/** Độ to (dB) của từng khung 10ms. */
function frameLoudness(samples: Float32Array, sampleRate: number): Float32Array {
  const size = Math.round((sampleRate * FRAME_MS) / 1000);
  const count = Math.floor(samples.length / size);
  const db = new Float32Array(count);
  for (let f = 0; f < count; f++) {
    let sum = 0;
    for (let i = f * size; i < (f + 1) * size; i++) sum += samples[i] * samples[i];
    db[f] = 20 * Math.log10(Math.sqrt(sum / size) + 1e-9);
  }
  return db;
}

function percentile(values: Float32Array, p: number): number {
  const sorted = Float32Array.from(values).sort();
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

/**
 * Chọn N-1 điểm cắt bằng quy hoạch động: ưu tiên khoảng lặng dài và gần vị trí
 * ước lượng theo độ dài chữ của từng câu, đồng thời giữ đúng thứ tự các câu.
 */
function chooseCuts(candidates: CutCandidate[], expected: number[], spanMs: number): CutCandidate[] {
  const mid = (c: CutCandidate) => (c.startMs + c.endMs) / 2;
  const score = (c: CutCandidate, k: number) => {
    const pause = c.synthetic ? -1 : Math.min(c.endMs - c.startMs, 1200) / 400;
    const distance = Math.abs(mid(c) - expected[k]) / spanMs;
    return pause - distance * 10;
  };

  const K = expected.length;
  const M = candidates.length;
  const dp: number[][] = Array.from({ length: K }, () => new Array(M).fill(-Infinity));
  const from: number[][] = Array.from({ length: K }, () => new Array(M).fill(-1));

  for (let j = 0; j < M; j++) dp[0][j] = score(candidates[j], 0);
  for (let k = 1; k < K; k++) {
    for (let j = 0; j < M; j++) {
      const own = score(candidates[j], k);
      for (let i = 0; i < j; i++) {
        if (dp[k - 1][i] === -Infinity || mid(candidates[j]) - mid(candidates[i]) < MIN_SENTENCE_MS) continue;
        if (dp[k - 1][i] + own > dp[k][j]) {
          dp[k][j] = dp[k - 1][i] + own;
          from[k][j] = i;
        }
      }
    }
  }

  let best = 0;
  for (let j = 1; j < M; j++) if (dp[K - 1][j] > dp[K - 1][best]) best = j;
  const picked: CutCandidate[] = [];
  for (let k = K - 1, j = best; k >= 0; j = from[k][j], k--) picked.unshift(candidates[j]);
  return picked;
}

/**
 * Cắt file audio thành các câu dựa vào khoảng lặng, dùng độ dài chữ của từng câu
 * trong văn bản để đoán điểm cắt. Không cần AI, chạy tức thì trên trình duyệt.
 */
export function splitBySilence(samples: Float32Array, sampleRate: number, sentences: string[]): SplitSentence[] {
  const db = frameLoudness(samples, sampleRate);
  const totalMs = (samples.length / sampleRate) * 1000;
  const floor = percentile(db, 0.1);
  const speech = percentile(db, 0.9);
  const threshold = floor + (speech - floor) * 0.3;

  let first = -1;
  let last = -1;
  for (let f = 0; f < db.length; f++) {
    if (db[f] >= threshold) {
      if (first < 0) first = f;
      last = f;
    }
  }
  if (first < 0 || speech - floor < 6) {
    throw new Error("Không tìm thấy giọng nói rõ ràng trong file audio.");
  }

  const speechStartMs = first * FRAME_MS;
  const speechEndMs = (last + 1) * FRAME_MS;
  const spanMs = speechEndMs - speechStartMs;

  // Tỉ lệ độ dài chữ → vị trí kết thúc dự kiến của từng câu
  const weights = sentences.map((s) => s.replace(/[^A-Za-z0-9]/g, "").length || 1);
  const total = weights.reduce((a, b) => a + b, 0);
  const expected: number[] = [];
  let acc = 0;
  for (let k = 0; k < sentences.length - 1; k++) {
    acc += weights[k];
    expected.push(speechStartMs + (spanMs * acc) / total);
  }

  const candidates: CutCandidate[] = expected.map((e) => ({ startMs: e, endMs: e, synthetic: true }));
  let runStart = -1;
  for (let f = first; f <= last + 1; f++) {
    const silent = f <= last && db[f] < threshold;
    if (silent && runStart < 0) runStart = f;
    if (!silent && runStart >= 0) {
      if ((f - runStart) * FRAME_MS >= MIN_PAUSE_MS) {
        candidates.push({ startMs: runStart * FRAME_MS, endMs: f * FRAME_MS, synthetic: false });
      }
      runStart = -1;
    }
  }
  candidates.sort((a, b) => a.startMs + a.endMs - (b.startMs + b.endMs));

  const cuts = expected.length > 0 ? chooseCuts(candidates, expected, spanMs) : [];
  const raw: SplitSentence[] = sentences.map((text, k) => {
    const startMs = k === 0 ? speechStartMs : cuts[k - 1].endMs;
    const endMs = k === sentences.length - 1 ? speechEndMs : cuts[k].startMs;
    return { text, startMs, endMs, words: [], wordsEstimated: true };
  });

  return padSentences(raw, totalMs).map((s) => ({ ...s, words: estimateWordTimings(s.text, s.endMs - s.startMs) }));
}

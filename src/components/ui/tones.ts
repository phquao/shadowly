import type { ScoreTone } from "@/lib/scoring/score";

export type Tone = "lavender" | "peach" | "mint" | "sky" | "butter";

/** Nền pastel + màu chữ đậm cùng tông (đủ tương phản). */
export const TONE_SOFT: Record<Tone, string> = {
  lavender: "bg-lavender-50 text-lavender-800",
  peach: "bg-peach-100 text-peach-800",
  mint: "bg-mint-100 text-mint-800",
  sky: "bg-sky-100 text-sky-800",
  butter: "bg-butter-100 text-butter-800",
};

export const SCORE_TONE: Record<ScoreTone, Tone> = {
  good: "mint",
  mid: "butter",
  bad: "peach",
};

/** Màu đặc dùng cho vòng điểm và thanh tiến độ. */
export const SCORE_FILL: Record<ScoreTone, { fill: string; track: string }> = {
  good: { fill: "#8fd3b0", track: "#ddf3e8" },
  mid: { fill: "#f2b33d", track: "#fff3c9" },
  bad: { fill: "#f7a88a", track: "#ffe3d6" },
};

import { scoreTone } from "@/lib/scoring/score";
import { SCORE_FILL } from "./tones";

interface ScoreRingProps {
  score: number;
  size?: number;
  thickness?: number;
  caption?: string;
  /** Ghi đè màu, ví dụ màu lavender cho điểm tổng */
  fill?: string;
  track?: string;
}

export function ScoreRing({ score, size = 104, thickness = 11, caption = "/ 100", fill, track }: ScoreRingProps) {
  const colors = SCORE_FILL[scoreTone(score)];
  const pct = Math.max(0, Math.min(100, score));
  const inner = size - thickness * 2;

  return (
    <div
      role="img"
      aria-label={`${score} trên 100 điểm`}
      className="flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(${fill ?? colors.fill} 0 ${pct}%, ${track ?? colors.track} ${pct}% 100%)`,
      }}
    >
      <div
        className="flex flex-col items-center justify-center rounded-full bg-surface"
        style={{ width: inner, height: inner }}
      >
        <span className="leading-none font-extrabold" style={{ fontSize: Math.round(size * 0.29) }}>
          {score}
        </span>
        <span className="mt-1 text-[11px] text-ink-muted">{caption}</span>
      </div>
    </div>
  );
}

import clsx from "clsx";
import type { SplitSentence } from "@/lib/split/types";
import { formatDuration } from "@/lib/format";

interface WaveformProps {
  peaks: number[];
  totalMs: number;
  sentences: SplitSentence[];
  selected: number;
  /** Vị trí đang phát (ms tính theo cả file), null khi không phát */
  playheadMs: number | null;
  onSelect: (index: number) => void;
}

const HEIGHT = 72;
const TICKS = 4;

/** Sóng âm cả file, vạch dọc là mốc cắt, phần tô đậm là câu đang chọn. Bấm vào sóng để chọn câu. */
export function Waveform({ peaks, totalMs, sentences, selected, playheadMs, onSelect }: WaveformProps) {
  const current = sentences[selected];
  const pct = (ms: number) => `${(Math.min(Math.max(ms / totalMs, 0), 1) * 100).toFixed(2)}%`;

  function selectAt(clientX: number, rect: DOMRect) {
    const ms = ((clientX - rect.left) / rect.width) * totalMs;
    let best = 0;
    let bestDistance = Infinity;
    sentences.forEach((s, i) => {
      const distance = ms < s.startMs ? s.startMs - ms : ms > s.endMs ? ms - s.endMs : 0;
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    onSelect(best);
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-3xl bg-surface px-3.5 pt-4 pb-3">
      <div
        className="relative flex cursor-pointer items-center gap-[2px]"
        style={{ height: HEIGHT }}
        onClick={(e) => selectAt(e.clientX, e.currentTarget.getBoundingClientRect())}
        role="presentation"
      >
        {peaks.map((peak, i) => {
          const ms = ((i + 0.5) / peaks.length) * totalMs;
          const inSelected = current && ms >= current.startMs && ms <= current.endMs;
          const inAny = sentences.some((s) => ms >= s.startMs && ms <= s.endMs);
          return (
            <div
              key={i}
              className={clsx("flex-1 rounded-[2px]", inSelected ? "bg-lavender-600" : inAny ? "bg-lavender-200" : "bg-track")}
              style={{ height: Math.max(3, Math.round(peak * (HEIGHT - 4))) }}
            />
          );
        })}

        {sentences.slice(1).map((s, k) => (
          <div
            key={k}
            aria-hidden="true"
            className={clsx(
              "absolute -top-1 -bottom-1 -ml-px w-0.5 rounded-sm",
              k === selected || k + 1 === selected ? "bg-lavender-600" : "bg-ink-faint",
            )}
            style={{ left: pct((sentences[k].endMs + s.startMs) / 2) }}
          />
        ))}

        {playheadMs !== null && (
          <div
            aria-hidden="true"
            className="absolute -top-2.5 -ml-[7px] size-3.5 rounded-full border-[3px] border-surface bg-lavender-600"
            style={{ left: pct(playheadMs) }}
          />
        )}
      </div>

      <div className="flex justify-between text-[11px] font-semibold text-ink-muted" aria-hidden="true">
        {Array.from({ length: TICKS + 1 }, (_, i) => (
          <span key={i}>{formatDuration((totalMs * i) / TICKS)}</span>
        ))}
      </div>
    </div>
  );
}

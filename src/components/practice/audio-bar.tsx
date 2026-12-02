import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { Spinner } from "@/components/ui/spinner";

interface AudioBarProps {
  loading: boolean;
  error: string | null;
  playing: boolean;
  currentMs: number;
  durationMs: number;
  rate: number;
  onToggle: () => void;
  onRestart: () => void;
  onCycleRate: () => void;
  onRetry: () => void;
  /** Tua tới mốc ms (bấm hoặc kéo trên thanh tiến độ, phím ←/→). */
  onSeek: (ms: number) => void;
}

function formatTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Thanh audio gọn cao 64px: play, tiến độ, thời gian, tốc độ, phát lại. */
export function AudioBar(props: AudioBarProps) {
  const { loading, error, playing, currentMs, durationMs, rate, onToggle, onRestart, onCycleRate, onRetry, onSeek } = props;

  if (error) {
    return (
      <div role="alert" className="flex h-16 items-center justify-between gap-3 rounded-full bg-peach-50 py-1.5 pr-2 pl-5">
        <span className="line-clamp-2 text-[13px] font-semibold text-peach-900">{error}</span>
        <button type="button" onClick={onRetry} className="h-10 shrink-0 rounded-full bg-peach-100 px-4 text-[13px] font-bold text-peach-800">
          Thử lại
        </button>
      </div>
    );
  }

  const progress = durationMs > 0 ? Math.min(100, (currentMs / durationMs) * 100) : 0;

  return (
    <div className="flex h-16 items-center gap-2.5 rounded-full bg-surface py-1.5 pr-3 pl-1.5">
      {loading ? (
        <div className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-lavender-200 text-lavender-800">
          <Spinner label="Đang sinh audio" />
        </div>
      ) : (
        <IconButton
          icon={playing ? "pause" : "play"}
          label={playing ? "Tạm dừng audio mẫu" : "Phát audio mẫu"}
          size="lg"
          shape="circle"
          surface="lavender"
          iconStrokeWidth={2.8}
          onClick={onToggle}
        />
      )}

      <SeekBar progress={progress} currentMs={currentMs} durationMs={durationMs} disabled={loading || durationMs <= 0} onSeek={onSeek} />

      <span className="shrink-0 text-xs font-semibold text-ink-muted tabular-nums">
        {formatTime(currentMs)} / {formatTime(durationMs)}
      </span>

      <button
        type="button"
        onClick={onCycleRate}
        aria-label={`Tốc độ phát ${rate}x, bấm để đổi`}
        className="h-9 min-w-14 shrink-0 rounded-full bg-ink px-2.5 text-xs font-extrabold text-white"
      >
        {rate}x
      </button>

      <IconButton icon="replay" label="Phát lại từ đầu" size="sm" shape="circle" surface="canvas" onClick={onRestart} disabled={loading} />
    </div>
  );
}

interface SeekBarProps {
  progress: number;
  currentMs: number;
  durationMs: number;
  disabled: boolean;
  onSeek: (ms: number) => void;
}

/** Thanh tiến độ tua được: bấm hoặc kéo để nhảy tới đoạn muốn nghe; phím ←/→ lùi/tới 1 giây. Vùng bấm cao 44px. */
function SeekBar({ progress, currentMs, durationMs, disabled, onSeek }: SeekBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const msAt = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return (Math.min(Math.max(clientX - rect.left, 0), rect.width) / rect.width) * durationMs;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    onSeek(msAt(event.clientX));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) onSeek(msAt(event.clientX));
  };
  const stop = () => {
    dragging.current = false;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const step = { ArrowLeft: -1000, ArrowDown: -1000, ArrowRight: 1000, ArrowUp: 1000 }[event.key];
    if (step !== undefined) onSeek(currentMs + step);
    else if (event.key === "Home") onSeek(0);
    else if (event.key === "End") onSeek(durationMs);
    else return;
    event.preventDefault();
  };

  return (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Tua audio mẫu"
      aria-valuemin={0}
      aria-valuemax={Math.round(durationMs / 1000)}
      aria-valuenow={Math.round(currentMs / 1000)}
      aria-valuetext={`${formatTime(currentMs)} / ${formatTime(durationMs)}`}
      aria-disabled={disabled || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={onKeyDown}
      className="group flex h-11 flex-1 cursor-pointer touch-none items-center rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-lavender-600 aria-disabled:cursor-default"
    >
      <div ref={trackRef} className="relative h-1.5 w-full rounded-full bg-track">
        <div className="h-full rounded-full bg-lavender-600" style={{ width: `${progress}%` }} />
        <span
          aria-hidden="true"
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lavender-600 shadow-sm ring-2 ring-white transition-transform group-hover:scale-125 group-focus-visible:scale-125 group-aria-disabled:hidden"
          style={{ left: `${progress}%` }}
        />
      </div>
    </div>
  );
}

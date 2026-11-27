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
}

function formatTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Thanh audio gọn cao 64px: play, tiến độ, thời gian, tốc độ, phát lại. */
export function AudioBar(props: AudioBarProps) {
  const { loading, error, playing, currentMs, durationMs, rate, onToggle, onRestart, onCycleRate, onRetry } = props;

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

      <div className="flex h-1 flex-1 rounded-full bg-track" aria-hidden="true">
        <div className="rounded-full bg-lavender-600" style={{ width: `${progress}%` }} />
      </div>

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

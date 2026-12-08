"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Spinner } from "@/components/ui/spinner";

export type RecordPhase = "idle" | "requesting" | "recording" | "assessing";

interface RecordControlsProps {
  phase: RecordPhase;
  onStart: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  canPrev: boolean;
  nextLabel: string;
  /** Lời nhắc khi chưa ghi âm; mặc định là lời nhắc của luyện từng câu */
  idleHint?: string;
  /** Ẩn hai nút chuyển câu (màn luyện cả bài chỉ có một lượt đọc) */
  hideNav?: boolean;
}

function RecordingTimer() {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  const seconds = Math.floor((now - startedAt) / 1000);
  return (
    <span className="tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

const HINT: Record<RecordPhase, string> = {
  idle: "Nghe xong, bấm mic và đọc theo nhé",
  requesting: "Đang mở micro…",
  recording: "Đang ghi âm, bấm để dừng",
  assessing: "Đang chấm điểm…",
};

export function RecordControls({
  phase,
  onStart,
  onStop,
  onPrev,
  onNext,
  canPrev,
  nextLabel,
  idleHint,
  hideNav,
}: RecordControlsProps) {
  const busy = phase !== "idle";

  return (
    <div className="flex flex-col items-center gap-3">
      <p aria-live="polite" className="flex items-center gap-2 text-sm text-ink-soft">
        {phase === "idle" && idleHint ? idleHint : HINT[phase]}
        {phase === "recording" && <RecordingTimer />}
      </p>
      <div className="flex items-center justify-center gap-7">
        {!hideNav && <IconButton icon="chevron-left" label="Câu trước" shape="circle" size="md" onClick={onPrev} disabled={!canPrev || busy} className="size-12" />}

        <button
          type="button"
          onClick={phase === "recording" ? onStop : onStart}
          disabled={phase === "requesting" || phase === "assessing"}
          aria-label={phase === "recording" ? "Dừng ghi âm" : "Bắt đầu ghi âm"}
          className={clsx(
            "flex size-[84px] items-center justify-center rounded-full border-8 border-peach-100 bg-peach-400 text-ink transition",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600 disabled:opacity-70",
            phase === "recording" && "animate-pulse-ring",
          )}
        >
          {phase === "assessing" || phase === "requesting" ? (
            <Spinner className="size-7" label={HINT[phase]} />
          ) : (
            <Icon name={phase === "recording" ? "stop" : "mic"} size={30} />
          )}
        </button>

        {!hideNav && <IconButton icon="chevron-right" label={nextLabel} shape="circle" size="md" onClick={onNext} disabled={busy} className="size-12" />}
      </div>
    </div>
  );
}

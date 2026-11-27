import clsx from "clsx";

export type SegmentStatus = "done" | "current" | "todo";

interface SegmentedProgressProps {
  segments: SegmentStatus[];
  label: string;
}

const COLOR: Record<SegmentStatus, string> = {
  done: "bg-mint-300",
  current: "bg-lavender-600",
  todo: "bg-line",
};

/** Thanh tiến độ chia đoạn, mỗi đoạn là một câu. */
export function SegmentedProgress({ segments, label }: SegmentedProgressProps) {
  const done = segments.filter((s) => s === "done").length;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={segments.length}
      aria-valuenow={done}
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${segments.length}, minmax(0, 1fr))` }}
    >
      {segments.map((status, index) => (
        <div key={index} className={clsx("h-1.5 rounded-full", COLOR[status])} />
      ))}
    </div>
  );
}

import clsx from "clsx";

interface CriteriaBarProps {
  label: string;
  /** Tên tiêu chí tiếng Anh, hiển thị mờ bên cạnh */
  hint?: string;
  score: number | null;
  color?: string;
  compact?: boolean;
}

/** Một tiêu chí chấm điểm kèm thanh ngang. score = null nghĩa là chưa hỗ trợ chấm. */
export function CriteriaBar({ label, hint, score, color = "#9d8ff2", compact }: CriteriaBarProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className={clsx("flex justify-between gap-2", compact ? "text-xs" : "text-sm")}>
        <span className={compact ? "text-ink-soft" : "font-semibold"}>
          {label}
          {hint && <span className="font-medium text-ink-muted"> · {hint}</span>}
        </span>
        <span className="font-extrabold" title={score === null ? "Giọng này chưa hỗ trợ chấm tiêu chí này" : undefined}>
          {score ?? "—"}
        </span>
      </div>
      <div className={clsx("flex rounded-full bg-track", compact ? "h-1.5" : "h-2")}>
        {score !== null && (
          <div className="rounded-full transition-[width] duration-500" style={{ width: `${score}%`, background: color }} />
        )}
      </div>
    </div>
  );
}

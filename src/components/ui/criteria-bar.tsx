import clsx from "clsx";

interface CriteriaBarProps {
  label: string;
  /** Tên tiêu chí tiếng Anh, hiển thị mờ bên cạnh */
  hint?: string;
  score: number | null;
  color?: string;
  compact?: boolean;
  /** Đặt trong lưới 2 cột: tên tiếng Anh nhỏ lại, điểm nằm cùng hàng với thanh */
  dense?: boolean;
}

/** Một tiêu chí chấm điểm kèm thanh ngang. score = null nghĩa là chưa hỗ trợ chấm. */
export function CriteriaBar({ label, hint, score, color = "#9d8ff2", compact, dense }: CriteriaBarProps) {
  const value = (
    <span className="font-extrabold" title={score === null ? "Giọng này chưa hỗ trợ chấm tiêu chí này" : undefined}>
      {score ?? "—"}
    </span>
  );
  const bar = (
    <div className={clsx("flex rounded-full bg-track", compact ? "h-1.5" : dense ? "h-2.5" : "h-2", dense && "min-w-0 flex-1")}>
      {score !== null && (
        <div className="rounded-full transition-[width] duration-500" style={{ width: `${score}%`, background: color }} />
      )}
    </div>
  );

  // Lưới 2 cột: nhãn một dòng riêng, điểm nằm cùng hàng với thanh để nhãn không bị cắt.
  if (dense) {
    return (
      <div className="flex flex-col gap-1.5 text-sm">
        <span className="truncate font-semibold">
          {label}
          {hint && <span className="text-[11px] font-medium text-ink-muted"> · {hint}</span>}
        </span>
        <div className="flex items-center gap-1.5">
          {bar}
          {/* Ô rộng cố định đủ 3 chữ số, canh trái: điểm luôn sát thanh và các thanh trong lưới dài bằng nhau. */}
          <span className="w-[26px] shrink-0 leading-none tabular-nums">{value}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className={clsx("flex justify-between gap-2", compact ? "text-xs" : "text-sm")}>
        <span className={compact ? "text-ink-soft" : "font-semibold"}>
          {label}
          {hint && <span className="font-medium text-ink-muted"> · {hint}</span>}
        </span>
        {value}
      </div>
      {bar}
    </div>
  );
}

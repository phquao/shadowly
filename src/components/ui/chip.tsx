import clsx from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { TONE_SOFT, type Tone } from "./tones";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: Tone;
  selected?: boolean;
  children: ReactNode;
}

/** Nút dạng viên thuốc, dùng cho đoạn mẫu và bộ lọc. */
export function Chip({ tone = "lavender", selected, className, type = "button", children, ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={clsx(
        "inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-semibold transition",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600",
        TONE_SOFT[tone],
        selected && "ring-2 ring-ink",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Nhãn tĩnh dạng viên thuốc (không bấm được). */
export function Badge({ tone = "lavender", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={clsx("inline-flex items-center rounded-full px-2.5 py-1.5 text-xs font-bold", TONE_SOFT[tone], className)}>
      {children}
    </span>
  );
}

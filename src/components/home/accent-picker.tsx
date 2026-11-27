import clsx from "clsx";
import { ACCENTS } from "@/lib/config/accents";
import type { AccentId } from "@/lib/types";

interface AccentPickerProps {
  value: AccentId;
  onChange: (accent: AccentId) => void;
  label?: string;
  /** Một hàng 4 nút chỉ hiện mã (US, UK…) */
  compact?: boolean;
}

export function AccentPicker({ value, onChange, label = "Giọng đọc", compact }: AccentPickerProps) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-[13px] font-bold">{label}</legend>
      <div className={clsx("grid gap-2", compact ? "grid-cols-4 gap-1.5" : "grid-cols-2")}>
        {ACCENTS.map((accent) => {
          const selected = accent.id === value;
          return (
            <label
              key={accent.id}
              title={accent.label}
              className={clsx(
                "flex cursor-pointer items-center justify-center gap-2 text-sm transition",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-lavender-600",
                compact ? "h-10 rounded-xl" : "h-12 rounded-[14px]",
                selected
                  ? "border-2 border-lavender-600 bg-lavender-100 font-bold"
                  : "border-[1.5px] border-line bg-surface font-semibold hover:border-lavender-400",
              )}
            >
              <input
                type="radio"
                name="accent"
                value={accent.id}
                checked={selected}
                onChange={() => onChange(accent.id)}
                className="sr-only"
                aria-label={accent.label}
              />
              {compact ? (
                <span className="text-[13px] font-extrabold">{accent.code}</span>
              ) : (
                <>
                  <span className={clsx("text-[11px] font-extrabold", selected ? "text-lavender-600" : "text-ink-muted")}>
                    {accent.code}
                  </span>
                  {accent.label}
                </>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

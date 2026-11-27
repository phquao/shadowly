import clsx from "clsx";
import { Icon, type IconName } from "@/components/ui/icon";
import type { AudioSource } from "@/lib/types";

const OPTIONS: { value: AudioSource; label: string; icon: IconName }[] = [
  { value: "tts", label: "Giọng AI", icon: "sparkle" },
  { value: "upload", label: "File của tôi", icon: "upload" },
];

export function SourceToggle({ value, onChange }: { value: AudioSource; onChange: (value: AudioSource) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span id="source-label" className="text-[13px] font-bold">
        Nguồn audio
      </span>
      <div role="radiogroup" aria-labelledby="source-label" className="grid grid-cols-2 gap-1 rounded-2xl bg-surface p-1">
        {OPTIONS.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={clsx(
                "flex h-11 items-center justify-center gap-2 rounded-xl text-sm transition",
                selected ? "bg-ink font-extrabold text-white" : "font-bold text-ink-soft hover:bg-lavender-50",
              )}
            >
              <Icon name={option.icon} size={16} />
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

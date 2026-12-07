import clsx from "clsx";
import { Icon, type IconName } from "@/components/ui/icon";
import type { AudioSource } from "@/lib/types";

const OPTIONS: Record<AudioSource, { label: string; icon: IconName }> = {
  tts: { label: "Tạo giọng nói", icon: "sparkle" },
  upload: { label: "File của tôi", icon: "upload" },
  youtube: { label: "Link YouTube", icon: "youtube" },
};

interface SourceToggleProps {
  value: AudioSource;
  onChange: (value: AudioSource) => void;
  /** Các nguồn hiện trên nút, theo thứ tự */
  sources: AudioSource[];
}

export function SourceToggle({ value, onChange, sources }: SourceToggleProps) {
  return (
    <div className="flex flex-col gap-2">
      <span id="source-label" className="text-[13px] font-bold">
        Nguồn audio
      </span>
      <div
        role="radiogroup"
        aria-labelledby="source-label"
        className="grid gap-1 rounded-2xl bg-surface p-1"
        style={{ gridTemplateColumns: `repeat(${sources.length}, minmax(0, 1fr))` }}
      >
        {sources.map((source) => {
          const option = OPTIONS[source];
          const selected = source === value;
          return (
            <button
              key={source}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(source)}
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

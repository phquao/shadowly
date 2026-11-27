"use client";

import clsx from "clsx";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import { loadTts } from "@/hooks/use-tts";
import type { Voice } from "@/lib/types";

const PREVIEW_TEXT = "Hi there! Let's practice speaking English together.";

interface VoicePickerProps {
  voices: Voice[];
  value: string;
  onChange: (voiceId: string) => void;
}

export function VoicePicker({ voices, value, onChange }: VoicePickerProps) {
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function preview() {
    setError(null);
    setPreviewing(true);
    try {
      const audio = await loadTts(PREVIEW_TEXT, value);
      await new Audio(audio.url).play();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không phát được giọng mẫu.");
    } finally {
      setPreviewing(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3 rounded-[14px] bg-surface py-2.5 pr-2.5 pl-3.5">
        <div role="radiogroup" aria-label="Chọn giọng" className="flex gap-1.5">
          {voices.map((voice) => (
            <button
              key={voice.id}
              type="button"
              role="radio"
              aria-checked={voice.id === value}
              onClick={() => onChange(voice.id)}
              className={clsx(
                "h-9 rounded-[10px] px-3 text-[13px] font-bold transition",
                voice.id === value ? "bg-ink text-white" : "bg-canvas text-ink hover:bg-lavender-50",
              )}
            >
              {voice.name} · {voice.gender === "female" ? "Nữ" : "Nam"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={preview}
          disabled={previewing}
          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-lavender-50 px-3 text-[13px] font-bold text-lavender-800 disabled:opacity-60"
        >
          {previewing ? <Spinner className="size-3.5" label="Đang tải giọng mẫu" /> : <Icon name="play" size={14} strokeWidth={2.4} />}
          Nghe thử
        </button>
      </div>
      {error && <p className="text-xs font-semibold text-peach-900">{error}</p>}
    </div>
  );
}

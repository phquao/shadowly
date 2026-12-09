"use client";

import clsx from "clsx";
import { Icon } from "@/components/ui/icon";
import { normalizeWord, useSavedWords } from "@/store/saved-words-store";

interface SaveWordButtonProps {
  word: string;
  /** Câu hoặc đoạn văn chứa từ */
  context: string;
  voiceId: string;
  /** Màu nền/chữ khi chưa lưu, theo tông của khung chứa nút */
  className?: string;
  size?: "md" | "sm";
}

/** Nút đánh dấu: lưu từ vào "Từ đã lưu", bấm lần nữa để bỏ lưu. */
export function SaveWordButton({
  word,
  context,
  voiceId,
  className,
  size = "md",
}: SaveWordButtonProps) {
  const { isSaved, save, remove } = useSavedWords();
  const saved = isSaved(word);
  const name = normalizeWord(word);

  return (
    <button
      type="button"
      onClick={() =>
        saved ? remove(word) : save([{ word, context, voiceId }])
      }
      aria-pressed={saved}
      aria-label={saved ? `Bỏ lưu từ ${name}` : `Lưu từ ${name} để ôn lại`}
      title={saved ? "Đã lưu · bấm để bỏ lưu" : "Lưu để ôn lại"}
      className={clsx(
        "flex shrink-0 items-center justify-center rounded-xl",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600",
        size === "md" ? "size-11" : "size-10",
        saved
          ? "bg-lavender-600 text-white"
          : (className ?? "bg-lavender-100 text-lavender-800"),
      )}
    >
      <Icon
        name="bookmark"
        size={18}
        strokeWidth={2.2}
        fill={saved ? "currentColor" : "none"}
      />
    </button>
  );
}

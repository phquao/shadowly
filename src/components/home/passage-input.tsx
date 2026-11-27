import clsx from "clsx";
import { PASSAGE_MAX_CHARS, PASSAGE_MAX_SENTENCES } from "@/lib/config/practice";

interface PassageInputProps {
  value: string;
  sentenceCount: number;
  onChange: (value: string) => void;
  label?: string;
  optional?: boolean;
  placeholder?: string;
  rows?: number;
  maxChars?: number;
  maxSentences?: number;
}

export function PassageInput({
  value,
  sentenceCount,
  onChange,
  label = "Đoạn văn tiếng Anh",
  optional,
  placeholder = "Dán hoặc gõ đoạn văn tiếng Anh bạn muốn luyện…",
  rows = 6,
  maxChars = PASSAGE_MAX_CHARS,
  maxSentences = PASSAGE_MAX_SENTENCES,
}: PassageInputProps) {
  const tooManyChars = value.length > maxChars;
  const tooManySentences = sentenceCount > maxSentences;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="passage" className="text-[13px] font-bold">
        {label}
        {optional && <span className="font-semibold text-ink-muted"> (tuỳ chọn)</span>}
      </label>
      <div
        className={clsx(
          "flex flex-col gap-2 rounded-[20px] border-[1.5px] bg-surface px-4 py-3.5 focus-within:border-lavender-400",
          tooManyChars || tooManySentences ? "border-peach-300" : "border-line",
        )}
      >
        <textarea
          id="passage"
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="resize-none bg-transparent text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink-faint"
          aria-describedby="passage-meta"
        />
        <div id="passage-meta" className="flex justify-between text-xs text-ink-muted">
          <span className={clsx(tooManySentences && "font-bold text-peach-900")}>
            {sentenceCount} / {maxSentences} câu
          </span>
          <span className={clsx(tooManyChars && "font-bold text-peach-900")}>
            {value.length} / {maxChars} ký tự
          </span>
        </div>
      </div>
    </div>
  );
}

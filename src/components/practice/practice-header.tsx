import { IconButton } from "@/components/ui/icon-button";
import { SegmentedProgress, type SegmentStatus } from "@/components/ui/segmented-progress";

interface PracticeHeaderProps {
  index: number;
  total: number;
  segments: SegmentStatus[];
  meta: string;
  onBack: () => void;
  backLabel?: string;
}

export function PracticeHeader({ index, total, segments, meta, onBack, backLabel = "Quay lại" }: PracticeHeaderProps) {
  return (
    <header className="flex items-center gap-3">
      <IconButton icon="chevron-left" label={backLabel} onClick={onBack} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex justify-between gap-2 text-[13px] font-bold">
          <span>
            Câu {index + 1} / {total}
          </span>
          <span className="truncate font-semibold text-ink-muted">{meta}</span>
        </div>
        <SegmentedProgress segments={segments} label={`Đã luyện ${segments.filter((s) => s === "done").length} trên ${total} câu`} />
      </div>
    </header>
  );
}

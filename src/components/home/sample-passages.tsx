import { Chip } from "@/components/ui/chip";
import { SAMPLE_PASSAGES } from "@/lib/config/samples";

interface SamplePassagesProps {
  current: string;
  onPick: (text: string) => void;
}

export function SamplePassages({ current, onPick }: SamplePassagesProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-bold">Hoặc thử đoạn mẫu</span>
      <div className="flex flex-wrap gap-2">
        {SAMPLE_PASSAGES.map((sample) => (
          <Chip key={sample.id} tone={sample.tone} selected={current === sample.text} onClick={() => onPick(sample.text)}>
            {sample.label}
          </Chip>
        ))}
      </div>
    </div>
  );
}

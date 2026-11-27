import clsx from "clsx";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { BottomBar, ErrorNote, Screen } from "@/components/ui/screen";

export type StepStatus = "done" | "active" | "todo";

export interface ProcessingStep {
  label: string;
  status: StepStatus;
  /** Tiến độ tải (byte), chỉ có ở bước tải mô hình */
  progress?: { loaded: number; total: number };
}

interface ProcessingViewProps {
  fileLabel: string;
  steps: ProcessingStep[];
  /** Hiện ghi chú "AI chạy trên máy" khi có bước dùng Whisper */
  onDevice: boolean;
  error: string | null;
  onCancel: () => void;
  onRetry?: () => void;
}

const MB = 1024 * 1024;

function StepMarker({ status, number }: { status: StepStatus; number: number }) {
  if (status === "done") {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-mint-100 text-mint-800">
        <Icon name="check" size={14} strokeWidth={3} />
      </span>
    );
  }
  if (status === "active") {
    return (
      <span
        aria-hidden="true"
        className="size-7 shrink-0 animate-spin rounded-full border-[3px] border-lavender-200 border-t-lavender-600"
      />
    );
  }
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-lavender-50 text-xs font-extrabold text-ink-muted">
      {number}
    </span>
  );
}

export function ProcessingView({ fileLabel, steps, onDevice, error, onCancel, onRetry }: ProcessingViewProps) {
  return (
    <Screen>
      <header className="flex items-center gap-3">
        <IconButton icon="close" label="Huỷ và quay lại" onClick={onCancel} />
        <span className="text-[15px] font-extrabold">Chuẩn bị bài luyện</span>
      </header>

      <div className="flex flex-1 flex-col justify-center gap-5">
        <div className="flex flex-col items-center gap-3.5 text-center">
          <div className="flex size-24 items-center justify-center rounded-[32px] bg-lavender-100 text-lavender-600">
            <Icon name="wave" size={48} strokeWidth={1.8} />
          </div>
          <h1 className="text-[22px] font-extrabold">{error ? "Chưa cắt được câu" : "Đang cắt câu…"}</h1>
          <p className="text-sm text-ink-soft">{fileLabel}</p>
        </div>

        <ol className="flex flex-col gap-4 rounded-3xl bg-surface px-5 py-[18px]" aria-live="polite">
          {steps.map((step, i) => (
            <li key={step.label} className="flex items-center gap-3">
              <StepMarker status={step.status} number={i + 1} />
              {step.status === "active" && step.progress ? (
                <div className="flex flex-1 flex-col gap-2">
                  <div className="flex justify-between text-sm font-extrabold">
                    <span>{step.label}</span>
                    {step.progress.total > 0 && (
                      <span className="text-lavender-600">
                        {Math.round((step.progress.loaded / step.progress.total) * 100)}%
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-track">
                    <div
                      className="h-full rounded-full bg-lavender-600 transition-[width]"
                      style={{
                        width: `${step.progress.total > 0 ? (step.progress.loaded / step.progress.total) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  {step.progress.total > 0 && (
                    <span className="text-xs text-ink-muted">
                      {Math.round(step.progress.loaded / MB)} / {Math.round(step.progress.total / MB)} MB
                    </span>
                  )}
                </div>
              ) : (
                <span
                  className={clsx(
                    "text-sm",
                    step.status === "active" ? "font-extrabold" : "font-semibold",
                    step.status === "done" ? "text-ink-soft" : step.status === "todo" && "text-ink-muted",
                  )}
                >
                  {step.label}
                </span>
              )}
            </li>
          ))}
        </ol>

        {error && <ErrorNote>{error}</ErrorNote>}

        {onDevice && !error && (
          <p className="flex items-start gap-2.5 rounded-2xl bg-sky-100 px-3.5 py-3 text-xs leading-normal text-sky-800">
            <Icon name="lock" size={16} strokeWidth={2.2} className="mt-0.5 shrink-0" />
            AI chạy ngay trên máy bạn, audio không gửi lên server. Mô hình chỉ tải một lần, lần sau sẽ nhanh hơn.
          </p>
        )}
      </div>

      <BottomBar>
        {error && onRetry ? (
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" variant="outline" onClick={onCancel}>
              Quay lại
            </Button>
            <Button size="lg" onClick={onRetry}>
              <Icon name="replay" size={16} strokeWidth={2.4} />
              Thử lại
            </Button>
          </div>
        ) : (
          <Button size="lg" variant="outline" block onClick={onCancel}>
            {error ? "Quay lại" : "Huỷ"}
          </Button>
        )}
      </BottomBar>
    </Screen>
  );
}

import { Icon } from "@/components/ui/icon";
import type { FeedbackSource, SessionFeedback } from "@/lib/types";

const TITLE: Record<FeedbackSource, string> = {
  openai: "Nhận xét từ AI",
  claude: "Nhận xét từ Claude",
  rules: "Gợi ý luyện tập",
};

interface FeedbackCardProps {
  feedback: SessionFeedback | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function FeedbackCard({ feedback, loading, error, onRetry }: FeedbackCardProps) {
  return (
    <section aria-labelledby="feedback-title" aria-busy={loading} className="flex flex-col gap-2.5 rounded-3xl bg-mint-100 px-5 py-[18px]">
      <div className="flex items-center gap-2">
        <div className="flex size-7 items-center justify-center rounded-[9px] bg-surface text-mint-800">
          <Icon name="sparkle" size={16} />
        </div>
        <h2 id="feedback-title" className="text-sm font-extrabold text-mint-800">
          {feedback ? TITLE[feedback.source ?? "claude"] : "Nhận xét tổng kết"}
        </h2>
      </div>

      {loading && (
        <div className="flex flex-col gap-2 py-1" aria-label="Đang viết nhận xét">
          <div className="h-3.5 w-full animate-pulse rounded-full bg-surface/70" />
          <div className="h-3.5 w-11/12 animate-pulse rounded-full bg-surface/70" />
          <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-surface/70" />
        </div>
      )}

      {error && !loading && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink">{error}</p>
          <button type="button" onClick={onRetry} className="h-9 shrink-0 rounded-xl bg-surface px-3 text-[13px] font-bold text-mint-800">
            Thử lại
          </button>
        </div>
      )}

      {feedback && !loading && (
        <>
          <p className="text-sm leading-relaxed">{feedback.overview}</p>
          <p className="text-sm leading-relaxed">
            <b>Gợi ý:</b> {feedback.tip}
          </p>
        </>
      )}
    </section>
  );
}

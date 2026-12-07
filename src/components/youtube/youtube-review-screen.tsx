"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Screen } from "@/components/ui/screen";
import { Spinner } from "@/components/ui/spinner";
import { SplitReview } from "@/components/upload/split-review";
import { YouTubeFrame } from "@/components/youtube/youtube-frame";
import { getAccent } from "@/lib/config/accents";
import { UPLOAD_MAX_SENTENCES } from "@/lib/config/practice";
import type { YTPlayer } from "@/lib/youtube/player";
import { usePracticeStore } from "@/store/practice-store";
import { useYouTubeStore, type YouTubeReview } from "@/store/youtube-store";

/** Kiểm tra mốc cắt cho bài YouTube: chỉ mở khi có câu khớp kém sau khi người học sửa phụ đề. */
export function YouTubeReviewScreen() {
  const router = useRouter();
  const review = useYouTubeStore((s) => s.review);

  useEffect(() => {
    if (!review) router.replace("/");
  }, [review, router]);

  if (!review) {
    return (
      <Screen className="items-center justify-center">
        <Spinner className="text-lavender-600" label="Đang mở" />
      </Screen>
    );
  }
  return <ReviewFlow review={review} />;
}

function ReviewFlow({ review }: { review: YouTubeReview }) {
  const router = useRouter();
  const startSession = usePracticeStore((s) => s.startSession);
  const setReview = useYouTubeStore((s) => s.setReview);
  const [player, setPlayer] = useState<YTPlayer | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flagged = review.sentences.filter((s) => s.needsReview).length;

  async function start() {
    setStarting(true);
    setError(null);
    try {
      await startSession({
        audioSource: "youtube",
        accent: review.accent,
        voiceId: getAccent(review.accent).voices[0].id,
        youtube: { ...review.video, captions: review.captionKind },
        sentences: review.sentences.slice(0, UPLOAD_MAX_SENTENCES).map(({ text, startMs, endMs, words }) => ({
          text,
          startMs,
          endMs,
          words,
        })),
      });
      router.push("/practice");
    } catch {
      setError("Không lưu được bài luyện trên trình duyệt. Thử lại nhé.");
      setStarting(false);
    }
  }

  return (
    <SplitReview
      audioUrl={null}
      ytPlayer={player}
      video={
        <div className="flex flex-col gap-3">
          {flagged > 0 && (
            <p className="rounded-[14px] bg-butter-100 px-3 py-2.5 text-[13px] leading-normal text-butter-800">
              {flagged} câu bạn đã sửa nhiều nên app chưa khớp chắc thời gian. Nghe thử và chỉnh lại nếu lệch.
            </p>
          )}
          <YouTubeFrame videoId={review.video.videoId} title={review.video.title} onPlayer={setPlayer} />
        </div>
      }
      peaks={[]}
      totalMs={review.video.durationMs || (review.sentences.at(-1)?.endMs ?? 0) + 1000}
      method="captions"
      sentences={review.sentences}
      onChange={(sentences) => setReview({ ...review, sentences })}
      onBack={() => router.push("/")}
      onStart={start}
      starting={starting}
      error={error}
    />
  );
}

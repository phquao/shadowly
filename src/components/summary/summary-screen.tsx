"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FeedbackCard } from "@/components/summary/feedback-card";
import { WeakWordsCard } from "@/components/summary/weak-words-card";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { CriteriaBar } from "@/components/ui/criteria-bar";
import { IconButton } from "@/components/ui/icon-button";
import { ScoreRing } from "@/components/ui/score-ring";
import { Screen } from "@/components/ui/screen";
import { Spinner } from "@/components/ui/spinner";
import { requestFeedback } from "@/lib/api/client";
import { getAccent } from "@/lib/config/accents";
import { GOOD_SCORE_THRESHOLD, RETRY_THRESHOLD } from "@/lib/config/practice";
import { scoreHeadline } from "@/lib/scoring/score";
import { summarizeSession, type SessionSummary } from "@/lib/scoring/summary";
import type { PracticeSession } from "@/lib/types";
import { usePracticeStore } from "@/store/practice-store";

export function SummaryScreen() {
  const router = useRouter();
  const session = usePracticeStore((s) => s.session);
  const loadCurrent = usePracticeStore((s) => s.loadCurrent);

  useEffect(() => {
    loadCurrent().then((current) => {
      if (!current) router.replace("/");
    });
  }, [loadCurrent, router]);

  if (!session) {
    return (
      <Screen className="items-center justify-center">
        <Spinner className="text-lavender-600" label="Đang tải kết quả" />
      </Screen>
    );
  }
  return <SummaryView session={session} />;
}

function buildFeedbackRequest(session: PracticeSession, summary: SessionSummary) {
  return {
    accentLabel: getAccent(session.accent).label,
    overall: summary.overall,
    criteria: {
      accuracy: summary.criteria.accuracy,
      fluency: summary.criteria.fluency,
      completeness: summary.criteria.completeness,
      prosody: summary.criteria.prosody,
    },
    sentences: session.sentences.flatMap((sentence, index) => {
      const best = session.progress[sentence.id]?.best;
      if (!best) return [];
      return [
        {
          index: index + 1,
          text: sentence.text,
          score: best.scores.pronunciation,
          weakWords: best.words
            .filter((w) => w.errorType !== "None" || w.accuracy < GOOD_SCORE_THRESHOLD)
            .slice(0, 20)
            .map((w) => ({
              word: w.word,
              issue: `${w.errorType}, ${w.accuracy} điểm${
                w.phonemes.length ? `, âm yếu: ${w.phonemes.filter((p) => p.score < 60).map((p) => p.phoneme).join(" ") || "không"}` : ""
              }`,
            })),
        },
      ];
    }),
  };
}

function SummaryView({ session }: { session: PracticeSession }) {
  const router = useRouter();
  const goTo = usePracticeStore((s) => s.goTo);
  const setFeedback = usePracticeStore((s) => s.setFeedback);
  const markCompleted = usePracticeStore((s) => s.markCompleted);

  const summary = useMemo(() => summarizeSession(session, RETRY_THRESHOLD), [session]);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const requestedRef = useRef(false);

  const fetchFeedback = useCallback(async () => {
    setFeedbackError(null);
    setFeedbackLoading(true);
    try {
      setFeedback(await requestFeedback(buildFeedbackRequest(session, summary)));
    } catch (error) {
      setFeedbackError(error instanceof Error ? error.message : "Không lấy được nhận xét.");
    } finally {
      setFeedbackLoading(false);
    }
  }, [session, summary, setFeedback]);

  useEffect(() => {
    if (summary.attempted === 0) return;
    markCompleted();
    if (session.feedback || requestedRef.current) return;
    requestedRef.current = true;
    void fetchFeedback();
  }, [summary.attempted, session.feedback, markCompleted, fetchFeedback]);

  function practiceWeakSentences() {
    goTo(summary.weakSentenceIndexes[0]);
    router.push("/practice");
  }

  const skipped = summary.total - summary.attempted;

  return (
    <Screen className="gap-4">
      <header className="flex items-center justify-between">
        <IconButton icon="close" label="Về trang chủ" onClick={() => router.push("/")} />
        <h1 className="text-[15px] font-extrabold">Kết quả bài luyện</h1>
        <IconButton icon="chevron-left" label="Quay lại luyện tập" onClick={() => router.push("/practice")} />
      </header>

      {summary.attempted === 0 ? (
        <Card padding="lg" className="flex flex-col items-center gap-3 text-center">
          <h2 className="text-lg font-extrabold">Bạn chưa luyện câu nào</h2>
          <p className="text-sm text-ink-soft">Ghi âm ít nhất một câu để xem điểm tổng kết nhé.</p>
          <Link href="/practice" className={buttonClasses({ size: "md" })}>
            Bắt đầu luyện
          </Link>
        </Card>
      ) : (
        <>
          <section className="flex flex-col items-center gap-3.5 rounded-[28px] bg-lavender-100 px-5 py-6" aria-label="Điểm tổng">
            <ScoreRing score={summary.overall} size={148} thickness={15} caption="điểm tổng" fill="#5b4bc4" track="#d9d2ff" />
            <div className="flex flex-col items-center gap-1 text-center">
              <h2 className="text-xl font-extrabold">{scoreHeadline(summary.overall)}</h2>
              <p className="text-[13px] text-ink-soft">
                {summary.attempted}/{summary.total} câu · {getAccent(session.accent).label}
                {skipped > 0 && ` · bỏ qua ${skipped} câu`}
              </p>
            </div>
          </section>

          <Card className="flex flex-col gap-3.5" aria-labelledby="criteria-title">
            <CardHeader id="criteria-title" title="4 tiêu chí" />
            <CriteriaBar label="Chính xác" hint="Accuracy" score={summary.criteria.accuracy} color="#9d8ff2" />
            <CriteriaBar label="Trôi chảy" hint="Fluency" score={summary.criteria.fluency} color="#8fd3b0" />
            <CriteriaBar label="Đầy đủ" hint="Completeness" score={summary.criteria.completeness} color="#8fc1f2" />
            <CriteriaBar label="Ngữ điệu" hint="Prosody" score={summary.criteria.prosody} color="#f7a88a" />
          </Card>

          <WeakWordsCard words={summary.weakWords} phonemes={summary.weakPhonemes} voiceId={session.voiceId} />

          <FeedbackCard
            feedback={session.feedback}
            loading={feedbackLoading}
            error={feedbackError}
            onRetry={fetchFeedback}
          />

          <div className="mt-auto flex flex-col gap-2 pt-2">
            {summary.weakSentenceIndexes.length > 0 && (
              <Button size="lg" block onClick={practiceWeakSentences}>
                Luyện lại các câu dưới {RETRY_THRESHOLD} điểm ({summary.weakSentenceIndexes.length})
              </Button>
            )}
            <Link href="/" className={buttonClasses({ size: "lg", variant: "outline", block: true })}>
              Bài luyện mới
            </Link>
          </div>
        </>
      )}
    </Screen>
  );
}

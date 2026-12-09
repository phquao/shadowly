"use client";

import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FeedbackCard } from "@/components/summary/feedback-card";
import { WeakWordsCard } from "@/components/summary/weak-words-card";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { CriteriaBar } from "@/components/ui/criteria-bar";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { ScoreRing } from "@/components/ui/score-ring";
import { Screen } from "@/components/ui/screen";
import { Spinner } from "@/components/ui/spinner";
import { requestFeedback } from "@/lib/api/client";
import { getAccent } from "@/lib/config/accents";
import { GOOD_SCORE_THRESHOLD, PASSAGE_PRACTICE_MAX_CHARS, RETRY_THRESHOLD } from "@/lib/config/practice";
import { scoreHeadline } from "@/lib/scoring/score";
import { summarizePassage, summarizeSession, type SessionSummary } from "@/lib/scoring/summary";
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
                w.phonemes.length
                  ? `, âm yếu: ${
                      w.phonemes
                        .filter((p) => p.score < 60)
                        .map((p) => p.phoneme)
                        .join(" ") || "không"
                    }`
                  : ""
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
  const passage = useMemo(() => summarizePassage(session), [session]);
  /** Phần đang xem ở khối điểm, tiêu chí và từ sai */
  const [view, setView] = useState<"sentences" | "passage">("sentences");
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

  /** Luyện lại từng câu: bắt đầu từ câu yếu đầu tiên, không có câu yếu thì từ câu đầu. */
  function practiceAgain() {
    goTo(summary.weakSentenceIndexes[0] ?? 0);
    router.push("/practice");
  }

  const skipped = summary.total - summary.attempted;
  const passageLength = session.sentences.reduce((sum, s) => sum + s.text.length + 1, -1);
  const weakCount = summary.weakSentenceIndexes.length;
  const canReadPassage = passageLength <= PASSAGE_PRACTICE_MAX_CHARS;
  const passageBest = passage?.overall ?? null;
  // Bài quá dài để đọc cả bài và cũng chưa có điểm cả bài: không cần nút chuyển.
  const showViews = canReadPassage || passage !== null;
  const current = view === "passage" ? passage : summary;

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
          {showViews && (
            <div role="tablist" aria-label="Xem điểm" className="grid grid-cols-2 gap-1 rounded-2xl bg-surface p-1">
              {(
                [
                  {
                    id: "sentences",
                    label: "Từng câu",
                    score: summary.overall,
                  },
                  { id: "passage", label: "Cả bài", score: passageBest },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={view === tab.id}
                  onClick={() => setView(tab.id)}
                  className={clsx(
                    "h-10 rounded-xl text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600",
                    view === tab.id ? "bg-lavender-600 text-white" : "text-ink hover:bg-lavender-50",
                  )}
                >
                  {tab.label} · {tab.score ?? "—"}
                </button>
              ))}
            </div>
          )}

          {current ? (
            <>
              <section
                className="flex items-center gap-4 rounded-[28px] bg-lavender-100 px-5 py-4"
                aria-label="Điểm tổng"
              >
                <ScoreRing
                  score={current.overall}
                  size={96}
                  thickness={10}
                  caption="điểm tổng"
                  fill="#5b4bc4"
                  track="#d9d2ff"
                />
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="text-xl font-extrabold">{scoreHeadline(current.overall)}</h2>
                  <p className="text-[13px] leading-snug text-ink-soft">
                    {view === "passage" && passage
                      ? `Đọc liền cả bài · ${passage.attempts} lần đọc · điểm lần tốt nhất`
                      : `${summary.attempted}/${summary.total} câu · ${getAccent(session.accent).label}${
                          skipped > 0 ? ` · bỏ qua ${skipped} câu` : ""
                        }`}
                  </p>
                </div>
              </section>

              <Card className="flex flex-col gap-3.5" aria-labelledby="criteria-title">
                <CardHeader id="criteria-title" title="4 tiêu chí" />
                {/* Lưới 2×2: mỗi ô chỉ rộng nửa thẻ nên tên tiếng Anh của tiêu chí dùng cỡ chữ nhỏ. */}
                <div className="grid grid-cols-2 gap-x-6 gap-y-3.5">
                  <CriteriaBar
                    label="Chính xác"
                    hint="Accuracy"
                    dense
                    score={current.criteria.accuracy}
                    color="#9d8ff2"
                  />
                  <CriteriaBar
                    label="Trôi chảy"
                    hint="Fluency"
                    dense
                    score={current.criteria.fluency}
                    color="#8fd3b0"
                  />
                  <CriteriaBar
                    label="Đầy đủ"
                    hint="Completeness"
                    dense
                    score={current.criteria.completeness}
                    color="#8fc1f2"
                  />
                  <CriteriaBar label="Ngữ điệu" hint="Prosody" dense score={current.criteria.prosody} color="#f7a88a" />
                </div>
              </Card>

              <WeakWordsCard
                key={view}
                words={current.weakWords}
                phonemes={current.weakPhonemes}
                voiceId={session.voiceId}
              />
            </>
          ) : (
            <Card padding="lg" className="flex flex-col items-center gap-3 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-800">
                <Icon name="mic" size={22} />
              </span>
              <h2 className="text-base font-extrabold">Chưa đọc cả bài</h2>
              <p className="text-sm text-ink-soft">Đọc liền một lượt để xem bạn nối câu và giữ nhịp thế nào.</p>
              <Link href="/practice/passage" className={buttonClasses({ size: "md" })}>
                Đọc cả bài
              </Link>
            </Card>
          )}

          <FeedbackCard
            feedback={session.feedback}
            loading={feedbackLoading}
            error={feedbackError}
            onRetry={fetchFeedback}
          />

          <div className="mt-auto flex flex-col gap-2 pt-2">
            {/* Hàng trên: hai cách luyện tiếp bài này. Hàng dưới: sang bài khác. */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="lg"
                variant="outline"
                className={clsx("gap-1.5 px-2 whitespace-nowrap", !canReadPassage && "col-span-2")}
                onClick={practiceAgain}
                aria-label={
                  weakCount > 0 ? `Luyện lại ${weakCount} câu dưới ${RETRY_THRESHOLD} điểm` : "Luyện lại từ câu đầu"
                }
              >
                <Icon name="replay" size={16} strokeWidth={2.4} className="shrink-0" />
                Luyện lại
                {weakCount > 0 && <span className="font-semibold opacity-80">({weakCount})</span>}
              </Button>
              {canReadPassage && (
                <Link
                  href="/practice/passage"
                  className={buttonClasses({
                    size: "lg",
                    variant: "outline",
                    className: "gap-1.5 px-2 whitespace-nowrap",
                  })}
                >
                  <Icon name="mic" size={16} className="shrink-0" />
                  Đọc cả bài
                  {passageBest !== null && <span className="font-semibold opacity-80">· {passageBest}</span>}
                </Link>
              )}
            </div>
            <Link href="/" className={buttonClasses({ size: "lg", block: true })}>
              Bài luyện mới
            </Link>
          </div>
        </>
      )}
    </Screen>
  );
}

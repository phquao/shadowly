"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CriteriaBar } from "@/components/ui/criteria-bar";
import { Icon } from "@/components/ui/icon";
import { ScoreRing } from "@/components/ui/score-ring";
import { BottomBar } from "@/components/ui/screen";
import { WordScoreText } from "@/components/practice/word-score-text";
import { useAudioPlayer, type AudioSegment } from "@/hooks/use-audio-player";
import { useSamplePlayer } from "@/hooks/use-sample-player";
import { RETRY_THRESHOLD } from "@/lib/config/practice";
import { scoreHeadline } from "@/lib/scoring/score";
import type { Sentence, SentenceProgress } from "@/lib/types";
import type { YTPlayer } from "@/lib/youtube/player";

interface SentenceResultProps {
  sentence: Sentence;
  progress: SentenceProgress;
  voiceId: string;
  sampleUrl: string | null;
  sampleSegment?: AudioSegment | null;
  /** Bài YouTube: phát mẫu bằng trình phát YouTube của bài */
  ytPlayer?: YTPlayer | null;
  recordingUrl: string | null;
  onRetry: () => void;
  onNext: () => void;
  nextLabel: string;
}

export function SentenceResult({
  sentence,
  progress,
  voiceId,
  sampleUrl,
  sampleSegment = null,
  ytPlayer = null,
  recordingUrl,
  onRetry,
  onNext,
  nextLabel,
}: SentenceResultProps) {
  const sample = useSamplePlayer(sampleUrl, ytPlayer, 1, sampleSegment);
  const mine = useAudioPlayer(recordingUrl);
  const result = progress.latest;
  if (!result) return null;

  const { scores } = result;
  const best = progress.best?.scores.pronunciation ?? scores.pronunciation;
  const needsRetry = scores.pronunciation < RETRY_THRESHOLD;

  const playSample = () => {
    mine.pause();
    sample.toggle();
  };
  const playMine = () => {
    sample.pause();
    mine.toggle();
  };

  return (
    <>
      <Card padding="lg" className="flex items-center gap-[18px] !py-5">
        <ScoreRing score={scores.pronunciation} />
        <div className="flex flex-col gap-1.5">
          <h2 className="text-lg font-extrabold">{scoreHeadline(scores.pronunciation)}</h2>
          <p className="text-[13px] leading-snug text-ink-soft">
            {needsRetry
              ? `Dưới ${RETRY_THRESHOLD} điểm, bạn thử lại một lần nữa nhé. App sẽ giữ điểm cao nhất.`
              : "Câu này ổn rồi, sang câu tiếp theo thôi!"}
          </p>
          {progress.attempts > 1 && (
            <p className="text-xs font-bold text-lavender-800">
              Lần thử {progress.attempts} · Điểm cao nhất: {best}
            </p>
          )}
        </div>
      </Card>

      <WordScoreText
        key={result.assessedAt}
        sentence={sentence.text}
        result={result}
        voiceId={voiceId}
        onPlayWord={() => {
          sample.pause();
          mine.pause();
        }}
      />

      <div className="grid grid-cols-2 gap-2">
        {[
          { label: "Chính xác", value: scores.accuracy },
          { label: "Trôi chảy", value: scores.fluency },
          { label: "Đầy đủ", value: scores.completeness },
          { label: "Ngữ điệu", value: scores.prosody },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl bg-surface px-3.5 py-3">
            <CriteriaBar label={item.label} score={item.value} compact />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="soft" tone="sky" onClick={playSample} disabled={!sampleUrl && !ytPlayer}>
          <Icon name={sample.playing ? "pause" : "play"} size={14} strokeWidth={2.4} />
          Nghe mẫu
        </Button>
        <Button variant="soft" tone="peach" onClick={playMine} disabled={!recordingUrl}>
          <Icon name={mine.playing ? "pause" : "play"} size={14} strokeWidth={2.4} />
          Giọng của tôi
        </Button>
      </div>

      <BottomBar>
        <div className="grid grid-cols-2 gap-2">
          <Button size="lg" variant={needsRetry ? "primary" : "outline"} onClick={onRetry}>
            <Icon name="replay" size={16} strokeWidth={2.4} />
            Thử lại
          </Button>
          <Button size="lg" variant={needsRetry ? "outline" : "primary"} onClick={onNext}>
            {nextLabel}
            <Icon name="arrow-right" size={16} strokeWidth={2.4} />
          </Button>
        </div>
      </BottomBar>
    </>
  );
}

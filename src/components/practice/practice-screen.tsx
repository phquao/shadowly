"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { AudioBar } from "@/components/practice/audio-bar";
import { KaraokeSubtitle } from "@/components/practice/karaoke-subtitle";
import { SyncBanner } from "@/components/sync/sync-banner";
import { PassageOverview } from "@/components/practice/passage-overview";
import { PracticeHeader } from "@/components/practice/practice-header";
import { RecordControls, type RecordPhase } from "@/components/practice/record-controls";
import { SentenceResult } from "@/components/practice/sentence-result";
import { BottomBar, ErrorNote, Screen } from "@/components/ui/screen";
import type { SegmentStatus } from "@/components/ui/segmented-progress";
import { Spinner } from "@/components/ui/spinner";
import { YouTubeFrame } from "@/components/youtube/youtube-frame";
import { useRecorder } from "@/hooks/use-recorder";
import { useSamplePlayer } from "@/hooks/use-sample-player";
import { useSentenceAudio, type SentenceAudioState } from "@/hooks/use-sentence-audio";
import { requestAssessment } from "@/lib/api/client";
import { toWav16k } from "@/lib/audio/wav";
import { findVoice, getAccent } from "@/lib/config/accents";
import { MAX_SENTENCES, PASSAGE_RECORDING_MS, PLAYBACK_RATES } from "@/lib/config/practice";
import type { AssessmentResult, PracticeSession, Sentence } from "@/lib/types";
import type { YTPlayer } from "@/lib/youtube/player";
import { usePracticeStore } from "@/store/practice-store";

export function PracticeScreen() {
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
        <Spinner className="text-lavender-600" label="Đang mở bài luyện" />
      </Screen>
    );
  }
  return <PracticeSessionView session={session} />;
}

function PracticeSessionView({ session }: { session: PracticeSession }) {
  const router = useRouter();
  const goTo = usePracticeStore((s) => s.goTo);
  const recordAttempt = usePracticeStore((s) => s.recordAttempt);
  const recordings = usePracticeStore((s) => s.recordings);
  const splitSentence = usePracticeStore((s) => s.splitSentence);
  const undoSplit = usePracticeStore((s) => s.undoSplit);
  const splitUndo = usePracticeStore((s) => s.splitUndo);
  const canSplit = (session.audioSource ?? "tts") === "tts" && session.sentences.length < MAX_SENTENCES;

  const index = session.currentIndex;
  const sentence = session.sentences[index];
  const progress = session.progress[sentence.id];
  const isLast = index === session.sentences.length - 1;
  const nextLabel = isLast ? "Xem tổng kết" : "Câu tiếp";

  const [resultFor, setResultFor] = useState<string | null>(null);
  const [rate, setRate] = useState(1);
  const [subtitleHidden, setSubtitleHidden] = useState(false);
  const sample = useSentenceAudio(session, index);
  const youtube = session.audioSource === "youtube" ? session.youtube : null;
  // Trình phát YouTube tạo một lần cho cả bài, các câu dùng chung (tạo lại mỗi câu sẽ chậm)
  const [ytPlayer, setYtPlayer] = useState<YTPlayer | null>(null);

  const sourceLabel = session.audioSource === "upload" ? " · File của tôi" : youtube ? " · YouTube" : "";
  const voice = sourceLabel ? null : findVoice(session.voiceId)?.voice;
  const meta = `${getAccent(session.accent).label}${voice ? ` · ${voice.name}` : sourceLabel}`;

  const segments: SegmentStatus[] = session.sentences.map((s, i) =>
    i === index ? "current" : session.progress[s.id]?.best ? "done" : "todo",
  );

  function goToSentence(next: number) {
    setResultFor(null);
    goTo(next);
  }

  function next() {
    if (isLast) router.push("/summary");
    else goToSentence(index + 1);
  }

  const showResult = resultFor === sentence.id && progress?.latest;

  return (
    <Screen>
      <PracticeHeader
        index={index}
        total={session.sentences.length}
        segments={segments}
        meta={showResult ? `Lần thử ${progress.attempts}` : meta}
        backLabel={showResult ? "Quay lại luyện câu này" : "Về trang chủ"}
        onBack={() => (showResult ? setResultFor(null) : router.push("/"))}
      />

      <SyncBanner />

      {youtube && (
        <YouTubeFrame
          videoId={youtube.videoId}
          title={youtube.title}
          onPlayer={setYtPlayer}
          segment={sample.audio?.segment}
        />
      )}

      {showResult ? (
        <SentenceResult
          sentence={sentence}
          progress={progress}
          voiceId={session.voiceId}
          sampleUrl={sample.audio?.url ?? null}
          sampleSegment={sample.audio?.segment ?? null}
          ytPlayer={ytPlayer}
          recordingUrl={recordings[sentence.id] ?? null}
          onRetry={() => setResultFor(null)}
          onNext={next}
          nextLabel={nextLabel}
        />
      ) : (
        <>
          <PassageOverview
            sentences={session.sentences}
            progress={session.progress}
            currentIndex={index}
            onSelect={goToSentence}
          />
          <PracticeStage
            key={sentence.id}
            session={session}
            sentence={sentence}
            sample={sample}
            ytPlayer={ytPlayer}
            waitingForVideo={Boolean(youtube) && !ytPlayer}
            rate={rate}
            onCycleRate={() => setRate(PLAYBACK_RATES[(PLAYBACK_RATES.findIndex((r) => r === rate) + 1) % PLAYBACK_RATES.length])}
            subtitleHidden={subtitleHidden}
            onToggleSubtitle={() => setSubtitleHidden((v) => !v)}
            canPrev={index > 0}
            onPrev={() => goToSentence(index - 1)}
            onNext={next}
            nextLabel={nextLabel}
            bestScore={progress?.best?.scores.pronunciation ?? null}
            onShowResult={() => setResultFor(sentence.id)}
            onSplit={canSplit ? (cut) => splitSentence(sentence.id, cut) : undefined}
            splitNote={
              splitUndo?.id === session.id ? (
                <div
                  role="status"
                  className="flex items-center justify-between gap-3 rounded-2xl bg-lavender-50 px-4 py-2.5 text-sm font-semibold text-lavender-800"
                >
                  <span>Đã ngắt câu {index + 1} thành 2 câu.</span>
                  <Button variant="outline" size="sm" onClick={undoSplit}>
                    Hoàn tác
                  </Button>
                </div>
              ) : null
            }
            onAssessed={(result, recording) => {
              recordAttempt(sentence.id, result, recording);
              setResultFor(sentence.id);
            }}
          />
        </>
      )}
    </Screen>
  );
}

interface PracticeStageProps {
  session: PracticeSession;
  sentence: Sentence;
  sample: SentenceAudioState;
  /** Bài YouTube: trình phát dùng chung của cả bài (null khi chưa sẵn sàng) */
  ytPlayer: YTPlayer | null;
  waitingForVideo: boolean;
  rate: number;
  onCycleRate: () => void;
  subtitleHidden: boolean;
  onToggleSubtitle: () => void;
  canPrev: boolean;
  onPrev: () => void;
  onNext: () => void;
  nextLabel: string;
  bestScore: number | null;
  onShowResult: () => void;
  onSplit?: (cut: number) => void;
  /** Dòng báo vừa ngắt câu, kèm nút hoàn tác */
  splitNote?: ReactNode;
  /** "passage": luyện đọc cả bài — ghi âm dài hơn, chấm theo đoạn văn, không có nút chuyển câu */
  mode?: "sentence" | "passage";
  onAssessed: (result: AssessmentResult, recording: Blob) => void;
}

/** Phần nghe – nói của một câu. Đặt key theo câu để audio và ghi âm reset khi đổi câu. */
export function PracticeStage(props: PracticeStageProps) {
  const { session, sentence, sample, rate, bestScore } = props;
  const passage = props.mode === "passage";
  const player = useSamplePlayer(sample.audio?.url ?? null, props.ytPlayer, rate, sample.audio?.segment ?? null);
  const [assessing, setAssessing] = useState(false);
  const [assessError, setAssessError] = useState<string | null>(null);

  const recorder = useRecorder(async (recording) => {
    setAssessing(true);
    try {
      const wav = await toWav16k(recording);
      const result = await requestAssessment(wav, sentence.text, session.accent, passage ? "passage" : "sentence");
      props.onAssessed(result, recording);
    } catch (error) {
      setAssessError(error instanceof Error ? error.message : "Không chấm được điểm. Thử lại nhé.");
      setAssessing(false);
    }
  }, passage ? PASSAGE_RECORDING_MS : undefined);

  const phase: RecordPhase = assessing ? "assessing" : recorder.state;

  function startRecording() {
    player.pause();
    setAssessError(null);
    void recorder.start();
  }

  const error = assessError ?? recorder.error;

  return (
    <>
      <KaraokeSubtitle
        text={sentence.text}
        words={sample.audio?.words ?? []}
        currentMs={player.currentMs}
        active={player.playing || (player.currentMs > 0 && player.currentMs < player.durationMs)}
        hidden={props.subtitleHidden}
        onToggleHidden={props.onToggleSubtitle}
        voiceId={session.voiceId}
        onWordPlay={player.pause}
        compact={passage}
        onSplit={phase === "idle" ? props.onSplit : undefined}
        onSplitOpen={player.pause}
      />

      {props.splitNote}

      <AudioBar
        loading={sample.loading || props.waitingForVideo}
        error={sample.error}
        playing={player.playing}
        currentMs={player.currentMs}
        durationMs={player.durationMs || sample.audio?.durationMs || 0}
        rate={rate}
        onToggle={player.toggle}
        onRestart={player.restart}
        onCycleRate={props.onCycleRate}
        onRetry={sample.retry}
        onSeek={player.seek}
      />

      {bestScore !== null && (
        <button
          type="button"
          onClick={props.onShowResult}
          className="self-center text-[13px] font-bold text-lavender-800 underline underline-offset-4"
        >
          Điểm cao nhất {passage ? "cả bài" : "câu này"}: {bestScore} · Xem kết quả
        </button>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}

      <BottomBar>
        <RecordControls
          phase={phase}
          onStart={startRecording}
          onStop={recorder.stop}
          canPrev={props.canPrev}
          onPrev={props.onPrev}
          onNext={props.onNext}
          nextLabel={props.nextLabel}
          hideNav={passage}
          idleHint={passage ? "Nghe xong, bấm mic và đọc cả bài nhé" : undefined}
        />
      </BottomBar>
    </>
  );
}

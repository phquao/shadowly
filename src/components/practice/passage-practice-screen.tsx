"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PracticeStage } from "@/components/practice/practice-screen";
import { SentenceResult } from "@/components/practice/sentence-result";
import { IconButton } from "@/components/ui/icon-button";
import { Screen } from "@/components/ui/screen";
import { Spinner } from "@/components/ui/spinner";
import { YouTubeFrame } from "@/components/youtube/youtube-frame";
import { usePassageAudio } from "@/hooks/use-passage-audio";
import { findVoice, getAccent } from "@/lib/config/accents";
import { PASSAGE_PRACTICE_MAX_CHARS, PLAYBACK_RATES } from "@/lib/config/practice";
import type { PracticeSession, Sentence } from "@/lib/types";
import type { YTPlayer } from "@/lib/youtube/player";
import { PASSAGE_RECORDING_KEY, usePracticeStore } from "@/store/practice-store";

/** "Luyện đọc cả bài": màn luyện giống luyện từng câu, nhưng câu mẫu là cả đoạn văn. */
export function PassagePracticeScreen() {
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
  return <PassagePracticeView session={session} />;
}

function PassagePracticeView({ session }: { session: PracticeSession }) {
  const router = useRouter();
  const recordPassageAttempt = usePracticeStore((s) => s.recordPassageAttempt);
  const recordingUrl = usePracticeStore((s) => s.recordings[PASSAGE_RECORDING_KEY] ?? null);
  const sample = usePassageAudio(session);
  const progress = session.passageProgress;

  const [showResult, setShowResult] = useState(false);
  const [rate, setRate] = useState(1);
  const [subtitleHidden, setSubtitleHidden] = useState(false);
  const youtube = session.audioSource === "youtube" ? session.youtube : null;
  const [ytPlayer, setYtPlayer] = useState<YTPlayer | null>(null);

  // Cả đoạn văn đóng vai "một câu" để dùng lại màn luyện và màn kết quả của từng câu.
  const passage: Sentence = useMemo(() => ({ id: PASSAGE_RECORDING_KEY, text: sample.text }), [sample.text]);
  const tooLong = sample.text.length > PASSAGE_PRACTICE_MAX_CHARS;

  const sourceLabel = session.audioSource === "upload" ? "File của tôi" : youtube ? "YouTube" : null;
  const meta = `${getAccent(session.accent).label} · ${sourceLabel ?? findVoice(session.voiceId)?.voice.name ?? ""}`;
  const back = () => (showResult ? setShowResult(false) : router.push("/summary"));
  const result = showResult && progress?.latest ? progress : null;

  return (
    <Screen>
      <header className="flex items-center gap-3">
        <IconButton icon="chevron-left" label={showResult ? "Quay lại luyện cả bài" : "Về màn tổng kết"} onClick={back} />
        <div className="flex min-w-0 flex-1 justify-between gap-2 text-[13px] font-bold">
          <span>Cả bài · {session.sentences.length} câu</span>
          <span className="truncate font-semibold text-ink-muted">{result ? `Lần thử ${result.attempts}` : meta}</span>
        </div>
      </header>

      {youtube && (
        <YouTubeFrame videoId={youtube.videoId} title={youtube.title} onPlayer={setYtPlayer} segment={sample.audio?.segment} />
      )}

      {tooLong ? (
        <p className="rounded-2xl bg-butter-50 px-4 py-3 text-sm font-semibold text-butter-800">
          Bài này dài hơn {PASSAGE_PRACTICE_MAX_CHARS} ký tự nên chưa đọc liền cả bài được. Bạn luyện từng câu nhé.
        </p>
      ) : result ? (
        <SentenceResult
          sentence={passage}
          progress={result}
          voiceId={session.voiceId}
          sampleUrl={sample.audio?.url ?? null}
          sampleSegment={sample.audio?.segment ?? null}
          ytPlayer={ytPlayer}
          recordingUrl={recordingUrl}
          onRetry={() => setShowResult(false)}
          onNext={() => router.push("/summary")}
          nextLabel="Xong"
        />
      ) : (
        <PracticeStage
          mode="passage"
          session={session}
          sentence={passage}
          sample={sample}
          ytPlayer={ytPlayer}
          waitingForVideo={Boolean(youtube) && !ytPlayer}
          rate={rate}
          onCycleRate={() => setRate(PLAYBACK_RATES[(PLAYBACK_RATES.findIndex((r) => r === rate) + 1) % PLAYBACK_RATES.length])}
          subtitleHidden={subtitleHidden}
          onToggleSubtitle={() => setSubtitleHidden((v) => !v)}
          canPrev={false}
          onPrev={() => undefined}
          onNext={() => router.push("/summary")}
          nextLabel="Xong"
          bestScore={progress?.best?.scores.pronunciation ?? null}
          onShowResult={() => setShowResult(true)}
          onAssessed={(assessed, recording) => {
            recordPassageAttempt(assessed, recording);
            setShowResult(true);
          }}
        />
      )}
    </Screen>
  );
}

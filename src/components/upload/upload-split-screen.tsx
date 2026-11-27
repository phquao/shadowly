"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { Screen } from "@/components/ui/screen";
import { ProcessingView, type ProcessingStep } from "@/components/upload/processing-view";
import { SplitReview } from "@/components/upload/split-review";
import { computePeaks, decodeToMono16k, type DecodedAudio } from "@/lib/audio/decode";
import { getAccent } from "@/lib/config/accents";
import { UPLOAD_MAX_SENTENCES } from "@/lib/config/practice";
import { formatDuration } from "@/lib/format";
import { splitBySilence } from "@/lib/split/silence";
import type { SplitMethod, SplitSentence } from "@/lib/split/types";
import { alignWithTranscript, sentencesFromWhisper } from "@/lib/split/whisper-align";
import { transcribeInBrowser } from "@/lib/split/whisper-client";
import { splitSentences } from "@/lib/text/sentences";
import { usePracticeStore } from "@/store/practice-store";
import { useUploadStore, type UploadDraft } from "@/store/upload-store";

const WAVEFORM_BARS = 64;

const STEP = {
  decode: "Đọc file audio",
  silence: "Tìm khoảng lặng giữa các câu",
  model: "Tải mô hình AI (lần đầu)",
  transcribe: "Nhận dạng giọng nói",
  split: "Chia thành từng câu",
} as const;

type StepKey = keyof typeof STEP;

function buildSteps(keys: StepKey[], active: StepKey, progress?: ProcessingStep["progress"]): ProcessingStep[] {
  const at = keys.indexOf(active);
  return keys.map((key, i) => ({
    label: STEP[key],
    status: i < at ? "done" : i === at ? "active" : "todo",
    progress: i === at ? progress : undefined,
  }));
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

export function UploadSplitScreen() {
  const router = useRouter();
  const draft = useUploadStore((s) => s.draft);

  useEffect(() => {
    if (!draft) router.replace("/");
  }, [draft, router]);

  if (!draft) {
    return (
      <Screen className="items-center justify-center">
        <Spinner className="text-lavender-600" label="Đang mở" />
      </Screen>
    );
  }
  return <UploadSplitFlow draft={draft} />;
}

type Mode = "initial" | "refine";

interface Processing {
  mode: Mode;
  steps: ProcessingStep[];
  onDevice: boolean;
  error: string | null;
}

function UploadSplitFlow({ draft }: { draft: UploadDraft }) {
  const router = useRouter();
  const startSession = usePracticeStore((s) => s.startSession);

  const transcriptSentences = useMemo(() => splitSentences(draft.transcript), [draft.transcript]);
  const hasTranscript = transcriptSentences.length > 0;

  const decodedRef = useRef<DecodedAudio | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [processing, setProcessing] = useState<Processing | null>({
    mode: "initial",
    steps: [],
    onDevice: !hasTranscript,
    error: null,
  });
  const [result, setResult] = useState<{ method: SplitMethod; sentences: SplitSentence[] } | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const run = useCallback(
    async (mode: Mode, signal: AbortSignal) => {
      const useWhisper = mode === "refine" || !hasTranscript;
      const keys: StepKey[] = useWhisper ? ["decode", "model", "transcribe", "split"] : ["decode", "silence"];
      const show = (active: StepKey, progress?: ProcessingStep["progress"]) => {
        if (!signal.aborted) setProcessing({ mode, steps: buildSteps(keys, active, progress), onDevice: useWhisper, error: null });
      };

      try {
        show("decode");
        if (!decodedRef.current) {
          try {
            decodedRef.current = await decodeToMono16k(draft.audio.file);
          } catch {
            throw new Error("Không giải mã được file audio này. Hãy thử file MP3, M4A hoặc WAV khác.");
          }
          setPeaks(computePeaks(decodedRef.current.samples, WAVEFORM_BARS));
        }
        const { samples, sampleRate, durationMs } = decodedRef.current;
        if (signal.aborted) return;

        let sentences: SplitSentence[];
        if (!useWhisper) {
          show("silence");
          // Nhường một frame để giao diện kịp vẽ bước hiện tại
          await new Promise((resolve) => setTimeout(resolve, 30));
          sentences = splitBySilence(samples, sampleRate, transcriptSentences);
        } else {
          const words = await transcribeInBrowser(
            samples,
            (progress) =>
              progress.stage === "loading"
                ? show("model", { loaded: progress.loaded, total: progress.total })
                : show("transcribe"),
            signal,
          );
          show("split");
          if (words.length === 0) throw new Error("AI không nghe được lời nói tiếng Anh nào trong file này.");
          sentences = hasTranscript
            ? alignWithTranscript(transcriptSentences, words, durationMs)
            : sentencesFromWhisper(words, durationMs);
          if (sentences.length === 0) throw new Error("Không chia được câu nào từ file này.");
        }

        if (signal.aborted) return;
        setResult({ method: useWhisper ? "whisper" : "silence", sentences });
        setProcessing(null);
      } catch (error) {
        if (isAbort(error) || signal.aborted) return;
        setProcessing((current) => ({
          mode,
          steps: current?.steps ?? [],
          onDevice: useWhisper,
          error: error instanceof Error ? error.message : "Có lỗi khi cắt câu.",
        }));
      }
    },
    [draft, hasTranscript, transcriptSentences],
  );

  const begin = useCallback(
    (mode: Mode) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      void run(mode, controller.signal);
    },
    [run],
  );

  useEffect(() => {
    begin("initial");
    return () => abortRef.current?.abort();
  }, [begin]);

  function cancelProcessing() {
    abortRef.current?.abort();
    // Đang căn lại bằng AI thì quay về kết quả cũ, còn lại thì về màn nhập
    if (processing?.mode === "refine" && result) setProcessing(null);
    else router.push("/");
  }

  async function startPractice() {
    if (!result) return;
    setStarting(true);
    setStartError(null);
    try {
      await startSession({
        audioSource: "upload",
        accent: draft.accent,
        voiceId: getAccent(draft.accent).voices[0].id,
        audio: draft.audio.file,
        upload: { name: draft.audio.file.name, durationMs: draft.audio.durationMs, method: result.method },
        sentences: result.sentences.slice(0, UPLOAD_MAX_SENTENCES).map(({ text, startMs, endMs, words }) => ({
          text,
          startMs,
          endMs,
          words,
        })),
      });
      router.push("/practice");
    } catch {
      setStartError("Không lưu được file audio trên trình duyệt (có thể do hết dung lượng hoặc đang ở chế độ ẩn danh).");
      setStarting(false);
    }
  }

  if (processing || !result) {
    return (
      <ProcessingView
        fileLabel={`${draft.audio.file.name} · ${formatDuration(draft.audio.durationMs)}`}
        steps={processing?.steps ?? []}
        onDevice={processing?.onDevice ?? false}
        error={processing?.error ?? null}
        onCancel={cancelProcessing}
        onRetry={() => begin(processing?.mode ?? "initial")}
      />
    );
  }

  return (
    <SplitReview
      audioUrl={draft.audio.url}
      peaks={peaks}
      totalMs={decodedRef.current?.durationMs ?? draft.audio.durationMs}
      method={result.method}
      sentences={result.sentences}
      onChange={(sentences) => setResult({ ...result, sentences })}
      onBack={() => router.push("/")}
      onRefineWithAi={result.method === "silence" && hasTranscript ? () => begin("refine") : undefined}
      onStart={startPractice}
      starting={starting}
      error={startError}
    />
  );
}

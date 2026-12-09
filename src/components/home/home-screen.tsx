"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useMemo, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { AccentPicker } from "@/components/home/accent-picker";
import {
  AudioFilePicker,
  type PickedAudio,
} from "@/components/home/audio-file-picker";
import { PassageInput } from "@/components/home/passage-input";
import { SamplePassages } from "@/components/home/sample-passages";
import { SourceToggle } from "@/components/home/source-toggle";
import { VoicePicker } from "@/components/home/voice-picker";
import { YouTubeSource } from "@/components/home/youtube-source";
import { Button } from "@/components/ui/button";
import { MigrationCard } from "@/components/sync/migration-card";
import { SyncBanner } from "@/components/sync/sync-banner";
import { Icon } from "@/components/ui/icon";
import { BottomBar, ErrorNote, Screen } from "@/components/ui/screen";
import { ACCENTS, getAccent } from "@/lib/config/accents";
import {
  PASSAGE_MAX_CHARS,
  PASSAGE_MAX_SENTENCES,
  SENTENCE_MAX_CHARS,
  SHOW_TTS_SOURCE,
  UPLOAD_MAX_SENTENCES,
  UPLOAD_TRANSCRIPT_MAX_CHARS,
} from "@/lib/config/practice";
import { SAMPLE_PASSAGES } from "@/lib/config/samples";
import { splitSentences } from "@/lib/text/sentences";
import type { AccentId, AudioSource } from "@/lib/types";
import { usePracticeStore } from "@/store/practice-store";
import { useUploadStore } from "@/store/upload-store";
import { useYouTubeStore } from "@/store/youtube-store";

function validate(passage: string, sentences: string[]): string | null {
  if (sentences.length === 0)
    return "Hãy nhập một đoạn văn tiếng Anh trước nhé.";
  if (passage.length > PASSAGE_MAX_CHARS)
    return `Đoạn văn tối đa ${PASSAGE_MAX_CHARS} ký tự.`;
  if (sentences.length > PASSAGE_MAX_SENTENCES)
    return `Đoạn văn tối đa ${PASSAGE_MAX_SENTENCES} câu.`;
  if (sentences.some((s) => s.length > SENTENCE_MAX_CHARS)) {
    return `Có câu dài hơn ${SENTENCE_MAX_CHARS} ký tự, hãy thêm dấu / vào chỗ muốn ngắt nhé.`;
  }
  return null;
}

function validateUpload(
  audio: PickedAudio | null,
  transcript: string,
  sentences: string[],
): string | null {
  if (!audio) return "Hãy chọn một file audio trước nhé.";
  if (transcript.length > UPLOAD_TRANSCRIPT_MAX_CHARS)
    return `Văn bản tối đa ${UPLOAD_TRANSCRIPT_MAX_CHARS} ký tự.`;
  if (sentences.length > UPLOAD_MAX_SENTENCES)
    return `Văn bản tối đa ${UPLOAD_MAX_SENTENCES} câu.`;
  return null;
}

/** `userMenu` là Server Component (đọc session) truyền từ page vào. */
export function HomeScreen({ userMenu }: { userMenu?: ReactNode }) {
  const router = useRouter();
  const startSession = usePracticeStore((s) => s.startSession);
  const draft = useUploadStore((s) => s.draft);
  const setDraft = useUploadStore((s) => s.setDraft);

  // Deep link từ web học (/learn): /?passage=...&accent=en-US điền sẵn đoạn văn.
  const searchParams = useSearchParams();
  const linkedPassage =
    searchParams.get("passage")?.trim().slice(0, PASSAGE_MAX_CHARS) || null;
  const linkedAccent = ACCENTS.find(
    (a) => a.id === searchParams.get("accent"),
  )?.id;
  const initialAccent = linkedAccent ?? draft?.accent ?? ACCENTS[0].id;

  const hasYouTubeDraft = useYouTubeStore((s) => Boolean(s.draft));
  // "Tạo giọng nói" (Giọng AI) đứng đầu; khi SHOW_TTS_SOURCE tắt thì ẩn, riêng link từ web học (?passage=) vẫn mở bằng nguồn này.
  const sources: AudioSource[] =
    SHOW_TTS_SOURCE || linkedPassage
      ? ["tts", "upload", "youtube"]
      : ["upload", "youtube"];
  const [source, setSource] = useState<AudioSource>(() => {
    if (linkedPassage) return "tts";
    if (draft && !hasYouTubeDraft) return "upload";
    return SHOW_TTS_SOURCE && !hasYouTubeDraft ? "tts" : "youtube";
  });
  const [passage, setPassage] = useState(
    linkedPassage ?? SAMPLE_PASSAGES[0].text,
  );
  const [accent, setAccent] = useState<AccentId>(initialAccent);
  const [voiceId, setVoiceId] = useState(getAccent(initialAccent).voices[0].id);
  const [audio, setAudio] = useState<PickedAudio | null>(draft?.audio ?? null);
  const [transcript, setTranscript] = useState(draft?.transcript ?? "");
  const [error, setError] = useState<string | null>(null);

  const sentences = useMemo(() => splitSentences(passage), [passage]);
  const transcriptSentences = useMemo(
    () => splitSentences(transcript),
    [transcript],
  );
  const accentConfig = getAccent(accent);

  function changeAccent(next: AccentId) {
    setAccent(next);
    setVoiceId(getAccent(next).voices[0].id);
  }

  async function start() {
    const problem = validate(passage, sentences);
    if (problem) {
      setError(problem);
      return;
    }
    await startSession({
      audioSource: "tts",
      passage: passage.trim(),
      accent,
      voiceId,
    });
    router.push("/practice");
  }

  function split() {
    const problem = validateUpload(audio, transcript, transcriptSentences);
    if (problem || !audio) {
      setError(problem);
      return;
    }
    setDraft({ audio, transcript: transcript.trim(), accent });
    router.push("/upload");
  }

  const clearError = () => setError(null);

  return (
    <Screen>
      <header className="flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2">
          {/* Web học English for Product Designers (file tĩnh, nên dùng <a> thay vì <Link>) */}
          <a
            href="/learn"
            className="flex h-11 items-center gap-1.5 rounded-[14px] bg-surface px-3 text-sm font-bold hover:bg-lavender-50"
          >
            <Icon name="sparkle" size={18} />
            Lộ trình học
          </a>
          {/* Màn hẹp không đủ chỗ: vào "Từ đã lưu" qua menu avatar */}
          <Link
            href="/words"
            aria-label="Từ đã lưu"
            title="Từ đã lưu"
            className="hidden size-11 sm:flex items-center justify-center rounded-[14px] bg-surface hover:bg-lavender-50"
          >
            <Icon name="bookmark" />
          </Link>
          <Link
            href="/history"
            aria-label="Lịch sử luyện tập"
            title="Lịch sử luyện tập"
            className="flex size-11 items-center justify-center rounded-[14px] bg-surface hover:bg-lavender-50"
          >
            <Icon name="history" />
          </Link>
          {userMenu}
        </div>
      </header>

      <MigrationCard />
      <SyncBanner />

      <div className="flex flex-col gap-1.5">
        <h1 className="text-[26px] leading-tight font-extrabold">
          Hôm nay bạn muốn luyện đoạn nào?
        </h1>
        <p className="text-sm text-ink-soft">
          {source === "tts"
            ? "Dán đoạn văn tiếng Anh, chọn giọng đọc và bắt đầu nói theo từng câu."
            : source === "youtube"
              ? "Dán link video YouTube có phụ đề tiếng Anh, app tự cắt thành từng câu để nói theo."
              : "Tải file audio tiếng Anh của bạn, app sẽ tự cắt thành từng câu để nói theo."}
        </p>
      </div>

      <SourceToggle
        sources={sources}
        value={source}
        onChange={(next) => {
          setSource(next);
          clearError();
        }}
      />

      {source === "youtube" ? (
        <YouTubeSource accent={accent} onAccentChange={changeAccent} />
      ) : source === "tts" ? (
        <>
          <PassageInput
            value={passage}
            sentenceCount={sentences.length}
            onChange={(value) => {
              setPassage(value);
              clearError();
            }}
          />
          <SamplePassages
            current={passage}
            onPick={(text) => {
              setPassage(text);
              clearError();
            }}
          />

          <div className="flex flex-col gap-2">
            <AccentPicker value={accent} onChange={changeAccent} />
            <VoicePicker
              voices={accentConfig.voices}
              value={voiceId}
              onChange={setVoiceId}
            />
          </div>
        </>
      ) : (
        <>
          <AudioFilePicker
            value={audio}
            onChange={(next) => {
              if (audio && audio.url !== draft?.audio.url)
                URL.revokeObjectURL(audio.url);
              setAudio(next);
              clearError();
            }}
          />

          <div className="flex flex-col gap-2">
            <PassageInput
              label="Văn bản của audio"
              optional
              rows={4}
              placeholder="Dán lời của audio để cắt câu nhanh và chính xác hơn…"
              value={transcript}
              sentenceCount={transcriptSentences.length}
              maxChars={UPLOAD_TRANSCRIPT_MAX_CHARS}
              maxSentences={UPLOAD_MAX_SENTENCES}
              onChange={(value) => {
                setTranscript(value);
                clearError();
              }}
            />
            <p className="flex items-start gap-2 rounded-[14px] bg-mint-100 px-3 py-2.5 text-xs leading-normal text-mint-800">
              <Icon
                name="check"
                size={16}
                strokeWidth={2.4}
                className="mt-0.5 shrink-0"
              />
              Có văn bản: cắt câu ngay lập tức theo khoảng lặng. Bỏ trống thì AI
              chạy trên máy bạn sẽ tự nhận dạng (lâu hơn, lần đầu tải mô hình
              ~80 MB).
            </p>
          </div>

          <AccentPicker
            value={accent}
            onChange={changeAccent}
            label="Accent để chấm điểm"
            compact
          />
        </>
      )}

      {source !== "youtube" && error && <ErrorNote>{error}</ErrorNote>}

      {source !== "youtube" && (
        <BottomBar>
          {source === "tts" ? (
            <Button size="lg" block onClick={start}>
              Tạo bài luyện
              <Icon name="arrow-right" size={18} strokeWidth={2.4} />
            </Button>
          ) : (
            <Button size="lg" block onClick={split}>
              <Icon name="scissors" size={18} strokeWidth={2.2} />
              Cắt câu tự động
            </Button>
          )}
        </BottomBar>
      )}
    </Screen>
  );
}

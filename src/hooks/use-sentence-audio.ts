"use client";

import { useEffect, useState } from "react";
import type { AudioSegment } from "@/hooks/use-audio-player";
import { prefetchTts, useTts } from "@/hooks/use-tts";
import { sliceTtsAudio } from "@/lib/split/tts-split";
import { audioStore } from "@/lib/storage/audio-store";
import type { PracticeSession, Sentence, WordTiming } from "@/lib/types";

export interface SentenceAudio {
  /** null với bài YouTube: tiếng mẫu phát bằng trình phát YouTube (useYouTubePlayer) */
  url: string | null;
  words: WordTiming[];
  durationMs: number;
  /** Chỉ có với file user tải lên / video YouTube: đoạn của câu */
  segment: AudioSegment | null;
}

export interface SentenceAudioState {
  audio: SentenceAudio | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

/** Object URL của file audio đã lưu trong IndexedDB, giữ lại để đổi câu không phải đọc lại. */
let cachedUpload: { sessionId: string; url: string } | null = null;

function loadUploadUrl(sessionId: string): Promise<string> {
  if (cachedUpload?.sessionId === sessionId) return Promise.resolve(cachedUpload.url);
  return audioStore.get(sessionId).then((blob) => {
    if (!blob) throw new Error("Không tìm thấy file audio của bài này trên trình duyệt. Hãy tải file lên lại nhé.");
    if (cachedUpload) URL.revokeObjectURL(cachedUpload.url);
    cachedUpload = { sessionId, url: URL.createObjectURL(blob) };
    return cachedUpload.url;
  });
}

export function useUploadedAudio(sessionId: string | null) {
  const [state, setState] = useState<{ sessionId: string; url: string | null; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    loadUploadUrl(sessionId).then(
      (url) => !cancelled && setState({ sessionId, url, error: null }),
      (error: Error) => !cancelled && setState({ sessionId, url: null, error: error.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [sessionId, attempt]);

  const current = state?.sessionId === sessionId ? state : null;
  return {
    url: current?.url ?? null,
    error: current?.error ?? null,
    loading: Boolean(sessionId) && !current,
    retry: () => {
      setState(null);
      setAttempt((n) => n + 1);
    },
  };
}

const noop = () => undefined;

/** Audio mẫu của một câu: giọng Azure, một đoạn trong file user tải lên, hoặc một đoạn video YouTube. */
export function useSentenceAudio(session: PracticeSession, index: number): SentenceAudioState {
  const sentence: Sentence = session.sentences[index];
  const source = session.audioSource ?? "tts";
  const isTts = source === "tts";
  // Câu đã ngắt dùng lại giọng đọc của câu gốc, không gọi Azure thêm lần nào.
  const tts = useTts(isTts ? (sentence.tts?.text ?? sentence.text) : undefined, session.voiceId);
  const upload = useUploadedAudio(source === "upload" ? session.id : null);

  const nextSentence = session.sentences[index + 1];
  const nextText = nextSentence?.tts?.text ?? nextSentence?.text;
  useEffect(() => {
    if (isTts) prefetchTts(nextText, session.voiceId);
  }, [isTts, nextText, session.voiceId]);

  if (isTts) {
    return {
      audio: tts.audio
        ? sentence.tts
          ? { url: tts.audio.url, ...sliceTtsAudio(sentence.tts, tts.audio) }
          : { ...tts.audio, segment: null }
        : null,
      loading: tts.loading,
      error: tts.error,
      retry: tts.retry,
    };
  }

  const startMs = sentence.startMs ?? 0;
  const endMs = sentence.endMs ?? startMs;
  const segment = { startMs, endMs };
  if (source === "youtube") {
    return {
      audio: { url: null, words: sentence.words ?? [], durationMs: endMs - startMs, segment },
      loading: false,
      error: null,
      retry: noop,
    };
  }
  return {
    audio: upload.url
      ? { url: upload.url, words: sentence.words ?? [], durationMs: endMs - startMs, segment }
      : null,
    loading: upload.loading,
    error: upload.error,
    retry: upload.retry,
  };
}

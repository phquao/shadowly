"use client";

import { useEffect, useState } from "react";
import type { AudioSegment } from "@/hooks/use-audio-player";
import { prefetchTts, useTts } from "@/hooks/use-tts";
import { audioStore } from "@/lib/storage/audio-store";
import type { PracticeSession, Sentence, WordTiming } from "@/lib/types";

export interface SentenceAudio {
  url: string;
  words: WordTiming[];
  durationMs: number;
  /** Chỉ có với file user tải lên: đoạn của câu trong file */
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

function useUploadedAudio(sessionId: string | null) {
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

/** Audio mẫu của một câu: giọng Azure hoặc một đoạn trong file user tải lên. */
export function useSentenceAudio(session: PracticeSession, index: number): SentenceAudioState {
  const sentence: Sentence = session.sentences[index];
  const isUpload = session.audioSource === "upload";
  const tts = useTts(isUpload ? undefined : sentence.text, session.voiceId);
  const upload = useUploadedAudio(isUpload ? session.id : null);

  const nextText = session.sentences[index + 1]?.text;
  useEffect(() => {
    if (!isUpload) prefetchTts(nextText, session.voiceId);
  }, [isUpload, nextText, session.voiceId]);

  if (!isUpload) {
    return {
      audio: tts.audio ? { ...tts.audio, segment: null } : null,
      loading: tts.loading,
      error: tts.error,
      retry: tts.retry,
    };
  }

  const startMs = sentence.startMs ?? 0;
  const endMs = sentence.endMs ?? startMs;
  return {
    audio: upload.url
      ? { url: upload.url, words: sentence.words ?? [], durationMs: endMs - startMs, segment: { startMs, endMs } }
      : null,
    loading: upload.loading,
    error: upload.error,
    retry: upload.retry,
  };
}

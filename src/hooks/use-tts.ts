"use client";

import { useEffect, useState } from "react";
import { requestTts } from "@/lib/api/client";
import { base64ToBlob } from "@/lib/audio/wav";
import type { WordTiming } from "@/lib/types";

export interface TtsAudio {
  url: string;
  words: WordTiming[];
  durationMs: number;
}

/** Cache trong bộ nhớ: mỗi câu + giọng chỉ gọi Azure một lần mỗi phiên. */
const cache = new Map<string, Promise<TtsAudio>>();

const cacheKey = (text: string, voiceId: string) => `${voiceId}|${text}`;

export function loadTts(text: string, voiceId: string): Promise<TtsAudio> {
  const key = cacheKey(text, voiceId);
  let pending = cache.get(key);
  if (!pending) {
    pending = requestTts(text, voiceId).then((res) => ({
      url: URL.createObjectURL(base64ToBlob(res.audioBase64, res.mimeType)),
      words: res.words,
      durationMs: res.durationMs,
    }));
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}

/** Sinh trước audio của câu tiếp theo để chuyển câu không phải chờ. */
export function prefetchTts(text: string | undefined, voiceId: string) {
  if (text) loadTts(text, voiceId).catch(() => undefined);
}

interface TtsState {
  key: string;
  audio: TtsAudio | null;
  error: string | null;
}

export function useTts(text: string | undefined, voiceId: string | undefined) {
  const key = text && voiceId ? cacheKey(text, voiceId) : null;
  const [state, setState] = useState<TtsState | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key || !text || !voiceId) return;
    let cancelled = false;
    loadTts(text, voiceId).then(
      (audio) => !cancelled && setState({ key, audio, error: null }),
      (error: Error) => !cancelled && setState({ key, audio: null, error: error.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [key, text, voiceId, attempt]);

  const current = state?.key === key ? state : null;
  return {
    audio: current?.audio ?? null,
    error: current?.error ?? null,
    loading: Boolean(key) && !current,
    retry: () => {
      setState(null);
      setAttempt((n) => n + 1);
    },
  };
}

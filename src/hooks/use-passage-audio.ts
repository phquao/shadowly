"use client";

import { useEffect, useMemo, useState } from "react";
import { type SentenceAudio, type SentenceAudioState, useUploadedAudio } from "@/hooks/use-sentence-audio";
import { loadTts } from "@/hooks/use-tts";
import { encodeWav } from "@/lib/audio/wav";
import { sliceTtsAudio } from "@/lib/split/tts-split";
import type { PracticeSession, Sentence, WordTiming } from "@/lib/types";

/** Khoảng nghỉ giữa hai câu khi ghép giọng đọc từng câu thành cả bài. */
const SENTENCE_GAP_MS = 250;

/** Cả đoạn văn của bài và vị trí ký tự bắt đầu của từng câu trong đó. */
export function passageOf(sentences: Sentence[]): { text: string; offsets: number[] } {
  const offsets: number[] = [];
  let text = "";
  for (const sentence of sentences) {
    if (text) text += " ";
    offsets.push(text.length);
    text += sentence.text;
  }
  return { text, offsets };
}

type PassageAudio = Omit<SentenceAudio, "segment">;

/**
 * Bài "Tạo giọng nói": ghép giọng đọc của từng câu thành một file.
 * Câu nào đã tạo giọng trong phiên này thì dùng lại, câu chưa có mới gọi Azure.
 */
async function buildTtsPassage(session: PracticeSession, offsets: number[]): Promise<PassageAudio> {
  const context = new AudioContext();
  try {
    const parts = await Promise.all(
      session.sentences.map(async (sentence) => {
        const audio = await loadTts(sentence.tts?.text ?? sentence.text, session.voiceId);
        const decoded = await context.decodeAudioData(await (await fetch(audio.url)).arrayBuffer());
        const slice = sentence.tts ? sliceTtsAudio(sentence.tts, audio) : null;
        const samples = decoded.getChannelData(0);
        const from = slice?.segment ? Math.floor((slice.segment.startMs / 1000) * decoded.sampleRate) : 0;
        const to = slice?.segment ? Math.ceil((slice.segment.endMs / 1000) * decoded.sampleRate) : samples.length;
        return {
          samples: samples.subarray(from, Math.min(to, samples.length)),
          sampleRate: decoded.sampleRate,
          words: slice?.segment ? slice.words : audio.words,
        };
      }),
    );

    const sampleRate = parts[0].sampleRate;
    const gap = Math.round((SENTENCE_GAP_MS / 1000) * sampleRate);
    const total = parts.reduce((sum, p) => sum + p.samples.length, 0) + gap * (parts.length - 1);
    const joined = new Float32Array(total);
    const words: WordTiming[] = [];
    let cursor = 0;
    parts.forEach((part, i) => {
      joined.set(part.samples, cursor);
      const startMs = (cursor / sampleRate) * 1000;
      part.words.forEach((w) => words.push({ ...w, offsetMs: w.offsetMs + startMs, textOffset: w.textOffset + offsets[i] }));
      cursor += part.samples.length + gap;
    });

    return { url: URL.createObjectURL(encodeWav(joined, sampleRate)), words, durationMs: (total / sampleRate) * 1000 };
  } finally {
    await context.close();
  }
}

/** Giữ file ghép của bài gần nhất để quay lại màn luyện cả bài không phải ghép lại. */
let cached: { key: string; audio: Promise<PassageAudio> } | null = null;

function loadTtsPassage(session: PracticeSession, offsets: number[]): Promise<PassageAudio> {
  const key = `${session.id}|${session.voiceId}|${session.sentences.map((s) => s.id).join(",")}`;
  if (cached?.key !== key) {
    const previous = cached;
    const audio = buildTtsPassage(session, offsets);
    cached = { key, audio };
    audio.catch(() => {
      if (cached?.key === key) cached = null;
    });
    void previous?.audio.then((old) => old.url && URL.revokeObjectURL(old.url)).catch(() => undefined);
  }
  return cached.audio;
}

const noop = () => undefined;

/** Tiếng mẫu của cả bài, cùng kiểu dữ liệu với tiếng mẫu một câu để dùng lại màn luyện. */
export function usePassageAudio(session: PracticeSession): SentenceAudioState & { text: string } {
  const source = session.audioSource ?? "tts";
  const { text, offsets } = useMemo(() => passageOf(session.sentences), [session.sentences]);
  const upload = useUploadedAudio(source === "upload" ? session.id : null);
  const [tts, setTts] = useState<{ session: PracticeSession; audio: PassageAudio | null; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (source !== "tts") return;
    let cancelled = false;
    loadTtsPassage(session, offsets).then(
      (audio) => !cancelled && setTts({ session, audio, error: null }),
      (error: Error) => !cancelled && setTts({ session, audio: null, error: error.message }),
    );
    return () => {
      cancelled = true;
    };
    // Chỉ ghép lại khi danh sách câu hoặc giọng đọc đổi, không ghép lại mỗi lần lưu điểm.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, session.id, session.voiceId, session.sentences, attempt]);

  if (source === "tts") {
    const current = tts?.session.sentences === session.sentences ? tts : null;
    return {
      text,
      audio: current?.audio ? { ...current.audio, segment: null } : null,
      loading: !current,
      error: current?.error ?? null,
      retry: () => {
        setTts(null);
        setAttempt((n) => n + 1);
      },
    };
  }

  // File tải lên / YouTube: cả bài là đoạn từ đầu câu đầu tới cuối câu cuối của file gốc.
  const first = session.sentences[0];
  const last = session.sentences[session.sentences.length - 1];
  const startMs = first?.startMs ?? 0;
  const endMs = last?.endMs ?? startMs;
  const words = session.sentences.flatMap((sentence, i) =>
    (sentence.words ?? []).map((w) => ({
      ...w,
      offsetMs: w.offsetMs + (sentence.startMs ?? 0) - startMs,
      textOffset: w.textOffset + offsets[i],
    })),
  );
  const segment = { startMs, endMs };
  if (source === "youtube") {
    return { text, audio: { url: null, words, durationMs: endMs - startMs, segment }, loading: false, error: null, retry: noop };
  }
  return {
    text,
    audio: upload.url ? { url: upload.url, words, durationMs: endMs - startMs, segment } : null,
    loading: upload.loading,
    error: upload.error,
    retry: upload.retry,
  };
}

"use client";

import { create } from "zustand";
import { practiceRepository } from "@/lib/repositories/practice-repository";
import { toSentences } from "@/lib/text/sentences";
import { audioStore } from "@/lib/storage/audio-store";
import type {
  AccentId,
  AssessmentResult,
  SessionFeedback,
  PracticeSession,
  Sentence,
  UploadedAudioInfo,
  YouTubeSourceInfo,
} from "@/lib/types";

type LoadStatus = "idle" | "loading" | "ready";

export type StartSessionInput =
  | { audioSource: "tts"; passage: string; accent: AccentId; voiceId: string }
  | {
      audioSource: "upload";
      accent: AccentId;
      voiceId: string;
      sentences: Omit<Sentence, "id">[];
      audio: Blob;
      upload: UploadedAudioInfo;
    }
  | {
      audioSource: "youtube";
      accent: AccentId;
      voiceId: string;
      sentences: Omit<Sentence, "id">[];
      youtube: YouTubeSourceInfo;
    };

interface PracticeState {
  session: PracticeSession | null;
  status: LoadStatus;
  /** Bản ghi âm gần nhất của từng câu (object URL), chỉ giữ trong bộ nhớ. */
  recordings: Record<string, string>;

  loadCurrent: () => Promise<PracticeSession | null>;
  openSession: (id: string) => Promise<PracticeSession | null>;
  startSession: (input: StartSessionInput) => Promise<PracticeSession>;
  goTo: (index: number) => void;
  recordAttempt: (sentenceId: string, result: AssessmentResult, recording: Blob) => void;
  setFeedback: (feedback: SessionFeedback) => void;
  markCompleted: () => void;
}

/** crypto.randomUUID chỉ có trên HTTPS/localhost, mở qua IP mạng LAN thì không có. */
function createId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function persist(session: PracticeSession) {
  void practiceRepository.save(session);
}

function touch(session: PracticeSession, patch: Partial<PracticeSession>): PracticeSession {
  return { ...session, ...patch, updatedAt: new Date().toISOString() };
}

export const usePracticeStore = create<PracticeState>((set, get) => ({
  session: null,
  status: "idle",
  recordings: {},

  async loadCurrent() {
    const existing = get().session;
    if (existing) return existing;
    set({ status: "loading" });
    const id = await practiceRepository.getCurrentId();
    const session = id ? await practiceRepository.get(id) : null;
    set({ session, status: "ready" });
    return session;
  },

  async openSession(id) {
    if (get().session?.id === id) return get().session;
    set({ status: "loading" });
    const session = await practiceRepository.get(id);
    if (session) void practiceRepository.setCurrentId(id);
    set({ session, status: "ready", recordings: {} });
    return session;
  },

  async startSession(input) {
    const now = new Date().toISOString();
    const id = createId();
    const sentences =
      input.audioSource === "tts"
        ? toSentences(input.passage)
        : input.sentences.map((s, index) => ({ ...s, id: `s${index + 1}` }));

    if (input.audioSource === "upload") await audioStore.save(id, input.audio);

    const session: PracticeSession = {
      id,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      passage: input.audioSource === "tts" ? input.passage : sentences.map((s) => s.text).join(" "),
      accent: input.accent,
      voiceId: input.voiceId,
      audioSource: input.audioSource,
      upload: input.audioSource === "upload" ? input.upload : null,
      youtube: input.audioSource === "youtube" ? input.youtube : null,
      sentences,
      progress: Object.fromEntries(sentences.map((s) => [s.id, { attempts: 0, best: null, latest: null }])),
      currentIndex: 0,
      feedback: null,
    };
    Object.values(get().recordings).forEach((url) => URL.revokeObjectURL(url));
    set({ session, status: "ready", recordings: {} });
    persist(session);
    void practiceRepository.setCurrentId(session.id);
    return session;
  },

  goTo(index) {
    const session = get().session;
    if (!session || index < 0 || index >= session.sentences.length) return;
    const next = touch(session, { currentIndex: index });
    set({ session: next });
    persist(next);
  },

  recordAttempt(sentenceId, result, recording) {
    const session = get().session;
    if (!session) return;
    const previous = session.progress[sentenceId] ?? { attempts: 0, best: null, latest: null };
    const best =
      !previous.best || result.scores.pronunciation >= previous.best.scores.pronunciation ? result : previous.best;

    const next = touch(session, {
      progress: {
        ...session.progress,
        [sentenceId]: { attempts: previous.attempts + 1, best, latest: result },
      },
      // Điểm thay đổi thì nhận xét cũ không còn đúng.
      feedback: null,
    });

    const recordings = { ...get().recordings };
    if (recordings[sentenceId]) URL.revokeObjectURL(recordings[sentenceId]);
    recordings[sentenceId] = URL.createObjectURL(recording);

    set({ session: next, recordings });
    persist(next);
  },

  setFeedback(feedback) {
    const session = get().session;
    if (!session) return;
    const next = touch(session, { feedback });
    set({ session: next });
    persist(next);
  },

  markCompleted() {
    const session = get().session;
    if (!session || session.completedAt) return;
    const next = touch(session, { completedAt: new Date().toISOString() });
    set({ session: next });
    persist(next);
  },
}));

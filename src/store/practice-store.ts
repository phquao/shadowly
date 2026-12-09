"use client";

import { create } from "zustand";
import { practiceRepository } from "@/lib/repositories/practice-repository";
import { MAX_SENTENCES } from "@/lib/config/practice";
import { splitTtsSentence } from "@/lib/split/tts-split";
import { toSentences } from "@/lib/text/sentences";
import { enqueue } from "@/lib/sync/engine";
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

/** Khoá của bản ghi "Luyện đọc cả bài" trong `recordings` (không trùng ID câu nào). */
export const PASSAGE_RECORDING_KEY = "passage";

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
  /** Trạng thái ngay trước lần ngắt câu gần nhất, để hoàn tác. Mất khi chuyển câu hoặc chấm điểm. */
  splitUndo: Pick<PracticeSession, "id" | "sentences" | "progress" | "currentIndex" | "feedback"> | null;

  loadCurrent: () => Promise<PracticeSession | null>;
  openSession: (id: string) => Promise<PracticeSession | null>;
  startSession: (input: StartSessionInput) => Promise<PracticeSession>;
  goTo: (index: number) => void;
  /** Ngắt câu của bài "Tạo giọng nói" tại vị trí ký tự `cut`. Trả về false khi không ngắt được. */
  splitSentence: (sentenceId: string, cut: number) => boolean;
  undoSplit: () => void;
  recordAttempt: (sentenceId: string, result: AssessmentResult, recording: Blob) => void;
  /** Lưu một lượt "Luyện đọc cả bài"; không đụng tới điểm từng câu và nhận xét của bài. */
  recordPassageAttempt: (result: AssessmentResult, recording: Blob) => void;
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
  splitUndo: null,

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
    set({ session, status: "ready", recordings: {}, splitUndo: null });
    return session;
  },

  async startSession(input) {
    const now = new Date().toISOString();
    const id = createId();
    const sentences =
      input.audioSource === "tts"
        ? toSentences(input.passage)
        : input.sentences.map((s, index) => ({ ...s, id: `s${index + 1}` }));

    if (input.audioSource === "upload") {
      await audioStore.save(id, input.audio);
      enqueue({ kind: "audio", id });
    }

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
    set({ session, status: "ready", recordings: {}, splitUndo: null });
    persist(session);
    void practiceRepository.setCurrentId(session.id);
    return session;
  },

  goTo(index) {
    const session = get().session;
    if (!session || index < 0 || index >= session.sentences.length) return;
    const next = touch(session, { currentIndex: index });
    set({ session: next, splitUndo: null });
    persist(next);
  },

  splitSentence(sentenceId, cut) {
    const session = get().session;
    if (!session || (session.audioSource ?? "tts") !== "tts") return false;
    if (session.sentences.length >= MAX_SENTENCES) return false;
    const index = session.sentences.findIndex((s) => s.id === sentenceId);
    const parts = index < 0 ? null : splitTtsSentence(session.sentences[index], cut);
    if (!parts) return false;

    // ID mới không trùng ID cũ nên điểm và bản ghi âm của câu gốc không dính sang hai nửa.
    const halves: Sentence[] = parts.map((part, i) => ({ ...part, id: `${sentenceId}${i === 0 ? "a" : "b"}` }));
    const sentences = [...session.sentences.slice(0, index), ...halves, ...session.sentences.slice(index + 1)];
    const progress = { ...session.progress };
    delete progress[sentenceId];
    halves.forEach((half) => (progress[half.id] = { attempts: 0, best: null, latest: null }));

    const next = touch(session, { sentences, progress, currentIndex: index, feedback: null });
    set({
      session: next,
      splitUndo: {
        id: session.id,
        sentences: session.sentences,
        progress: session.progress,
        currentIndex: index,
        feedback: session.feedback,
      },
    });
    persist(next);
    return true;
  },

  undoSplit() {
    const { session, splitUndo } = get();
    if (!session || !splitUndo || splitUndo.id !== session.id) return;
    const next = touch(session, {
      sentences: splitUndo.sentences,
      progress: splitUndo.progress,
      currentIndex: splitUndo.currentIndex,
      feedback: splitUndo.feedback,
    });
    set({ session: next, splitUndo: null });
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

    set({ session: next, recordings, splitUndo: null });
    persist(next);
  },

  recordPassageAttempt(result, recording) {
    const session = get().session;
    if (!session) return;
    const previous = session.passageProgress ?? { attempts: 0, best: null, latest: null };
    const best =
      !previous.best || result.scores.pronunciation >= previous.best.scores.pronunciation ? result : previous.best;
    const next = touch(session, { passageProgress: { attempts: previous.attempts + 1, best, latest: result } });

    const recordings = { ...get().recordings };
    if (recordings[PASSAGE_RECORDING_KEY]) URL.revokeObjectURL(recordings[PASSAGE_RECORDING_KEY]);
    recordings[PASSAGE_RECORDING_KEY] = URL.createObjectURL(recording);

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

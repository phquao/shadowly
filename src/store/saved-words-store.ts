"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { DOC_EVENT, enqueue, ready, setDocMeta } from "@/lib/sync/engine";
import { splitSentences } from "@/lib/text/sentences";

export interface SavedWord {
  /** Viết thường, không dấu câu; cũng là khoá để không lưu trùng */
  word: string;
  /** Câu gốc chứa từ (lần lưu gần nhất), để nhớ ngữ cảnh */
  sentence: string;
  /** Giọng của bài lúc lưu, dùng để nghe lại từ và câu */
  voiceId: string;
  savedAt: string;
}

export interface SaveWordInput {
  word: string;
  /** Câu hoặc đoạn văn chứa từ; đoạn dài sẽ được rút về đúng câu chứa từ */
  context: string;
  voiceId: string;
}

const STORAGE_KEY = "shadowly:savedWords";
/** Giới hạn để localStorage không phình mãi */
const MAX_WORDS = 500;

export const normalizeWord = (word: string) =>
  word
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");

/** Câu đầu tiên trong context có chứa từ; không tìm thấy thì lấy cả context. */
export function sentenceFor(word: string, context: string): string {
  const key = normalizeWord(word);
  const pattern = new RegExp(
    `(^|[^A-Za-z0-9'’-])${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^A-Za-z0-9'’-])`,
    "i",
  );
  const sentences = splitSentences(context);
  return (
    sentences.find((s) => pattern.test(s.replace(/’/g, "'"))) ?? context
  ).trim();
}

function read(): SavedWord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? (parsed as SavedWord[]).filter((w) => typeof w?.word === "string")
      : [];
  } catch {
    return [];
  }
}

function write(words: SavedWord[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
  } catch {
    // Hết chỗ hoặc trình duyệt chặn: danh sách vẫn đúng trong phiên này.
  }
  setDocMeta("savedWords", new Date().toISOString());
  enqueue({ kind: "doc", id: "savedWords" });
}

interface SavedWordsState {
  /** null: chưa đọc từ localStorage (lúc render trên server và lần render đầu) */
  words: SavedWord[] | null;
  load: () => void;
  save: (inputs: SaveWordInput[]) => void;
  remove: (word: string) => void;
}

/** Từ vựng user lưu để ôn lại. Lưu trên trình duyệt này, mới nhất đứng đầu. */
export const useSavedWordsStore = create<SavedWordsState>((set, get) => {
  const commit = (words: SavedWord[]) => {
    const next = words.slice(0, MAX_WORDS);
    write(next);
    set({ words: next });
  };
  const current = () => get().words ?? read();

  if (typeof window !== "undefined") {
    // Danh sách vừa được thay bằng bản từ tài khoản (máy khác sửa): đọc lại.
    window.addEventListener(DOC_EVENT, (event) => {
      if ((event as CustomEvent<{ key: string }>).detail?.key === "savedWords" && get().words !== null) set({ words: read() });
    });
  }

  return {
    words: null,
    load: () => {
      if (get().words !== null) return;
      set({ words: read() });
      // Kéo bản từ tài khoản về (nếu mới hơn, sự kiện ở trên sẽ cập nhật danh sách).
      void ready();
    },
    save: (inputs) => {
      const now = new Date().toISOString();
      const fresh = inputs
        .map((input) => ({
          word: normalizeWord(input.word),
          sentence: sentenceFor(input.word, input.context),
          voiceId: input.voiceId,
          savedAt: now,
        }))
        .filter((w) => w.word);
      const keys = new Set(fresh.map((w) => w.word));
      commit([...fresh, ...current().filter((w) => !keys.has(w.word))]);
    },
    remove: (word) =>
      commit(current().filter((w) => w.word !== normalizeWord(word))),
  };
});

/** Danh sách từ đã lưu (null khi chưa đọc xong) và các thao tác lưu/xoá. */
export function useSavedWords() {
  const words = useSavedWordsStore((s) => s.words);
  const load = useSavedWordsStore((s) => s.load);
  const save = useSavedWordsStore((s) => s.save);
  const remove = useSavedWordsStore((s) => s.remove);
  // Đọc localStorage sau khi mount để HTML trên server và lần render đầu khớp nhau.
  useEffect(load, [load]);
  const isSaved = (word: string) =>
    Boolean(words?.some((w) => w.word === normalizeWord(word)));
  return { words, save, remove, isSaved };
}

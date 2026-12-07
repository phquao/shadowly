"use client";

import { create } from "zustand";
import type { SplitSentence, TimedWord } from "@/lib/split/types";
import type { CaptionLine } from "@/lib/youtube/captions";
import type { CaptionKind, YouTubeVideo } from "@/lib/youtube/types";
import type { AccentId } from "@/lib/types";

/** Video + phụ đề đã lấy ở màn nhập (giữ lại khi quay về từ màn kiểm tra mốc cắt). */
export interface YouTubeDraft {
  link: string;
  video: YouTubeVideo;
  captionKind: CaptionKind;
  /** Mọi từ của phụ đề gốc, có mốc thời gian */
  words: TimedWord[];
  /** Câu của phụ đề gốc (cả video) */
  lines: CaptionLine[];
  /** Đoạn đang luyện: chỉ số câu [from, to) trong lines */
  range: [number, number];
  /** Lời người học đã sửa, mỗi dòng một câu */
  text: string;
}

/** Bài đang chờ kiểm tra mốc cắt (có câu khớp kém sau khi người học sửa phụ đề). */
export interface YouTubeReview {
  video: YouTubeVideo;
  captionKind: CaptionKind;
  accent: AccentId;
  sentences: SplitSentence[];
}

export const useYouTubeStore = create<{
  draft: YouTubeDraft | null;
  review: YouTubeReview | null;
  setDraft: (draft: YouTubeDraft | null) => void;
  setReview: (review: YouTubeReview | null) => void;
}>((set) => ({
  draft: null,
  review: null,
  setDraft: (draft) => set({ draft }),
  setReview: (review) => set({ review }),
}));

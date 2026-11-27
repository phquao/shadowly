"use client";

import { create } from "zustand";
import type { PickedAudio } from "@/components/home/audio-file-picker";
import type { AccentId } from "@/lib/types";

export interface UploadDraft {
  audio: PickedAudio;
  /** Văn bản user dán kèm, rỗng nếu để Whisper tự nhận dạng */
  transcript: string;
  accent: AccentId;
}

/**
 * File đang chờ cắt câu, chỉ giữ trong bộ nhớ giữa màn nhập và màn kiểm tra mốc cắt.
 * Quay lại màn nhập vẫn thấy file đã chọn.
 */
export const useUploadStore = create<{
  draft: UploadDraft | null;
  setDraft: (draft: UploadDraft) => void;
  clear: () => void;
}>((set) => ({
  draft: null,
  setDraft: (draft) => set({ draft }),
  clear: () => set({ draft: null }),
}));

/** Một dòng phụ đề. Mốc thời gian tính từ đầu video. */
export interface CaptionCue {
  startMs: number;
  endMs: number;
  text: string;
  /** Phụ đề tự động của YouTube có mốc thời gian từng từ (tính từ đầu video) */
  words?: { text: string; startMs: number }[];
}

/** manual: phụ đề do người làm · asr: phụ đề tự động · srt: file người học tải lên */
export type CaptionKind = "manual" | "asr" | "srt";

export interface YouTubeVideo {
  videoId: string;
  title: string;
  author: string;
  durationMs: number;
}

/** Kết quả GET /api/youtube */
export interface YouTubeLookup {
  video: YouTubeVideo;
  /** false: chủ video tắt phát nhúng, app không phát được */
  embeddable: boolean;
  /** null: video không có phụ đề tiếng Anh */
  captions: { kind: Exclude<CaptionKind, "srt">; cues: CaptionCue[] } | null;
}

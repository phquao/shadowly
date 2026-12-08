export type AccentId = "en-US" | "en-GB" | "en-AU" | "en-CA";

export type VoiceGender = "female" | "male";

export interface Voice {
  /** Tên voice của Azure, ví dụ "en-US-JennyNeural" */
  id: string;
  name: string;
  gender: VoiceGender;
}

export interface Sentence {
  id: string;
  text: string;
  /** Chỉ có khi audio là file user tải lên hoặc video YouTube: đoạn [startMs, endMs] của câu */
  startMs?: number;
  endMs?: number;
  /** Thời điểm từng từ, tính từ đầu câu (offsetMs) và vị trí trong câu (textOffset) */
  words?: WordTiming[];
  /**
   * Chỉ có khi câu được ngắt ra từ một câu dài hơn của bài "Tạo giọng nói":
   * câu gốc (để dùng lại giọng đọc đã tạo) và khoảng ký tự [start, end) của câu này trong câu gốc.
   */
  tts?: { text: string; start: number; end: number };
}

export type AudioSource = "tts" | "upload" | "youtube";

/** Bài luyện từ link YouTube: tiếng mẫu phát bằng trình phát YouTube nhúng. */
export interface YouTubeSourceInfo {
  videoId: string;
  title: string;
  author: string;
  durationMs: number;
  /** Nguồn phụ đề đã dùng để cắt câu */
  captions: "manual" | "asr" | "srt";
}

export interface UploadedAudioInfo {
  name: string;
  durationMs: number;
  /** Cách đã dùng để cắt câu */
  method: "silence" | "whisper";
}

/** Thời điểm đọc của một từ trong audio mẫu (lấy từ Azure word boundary). */
export interface WordTiming {
  text: string;
  offsetMs: number;
  durationMs: number;
  /** Vị trí ký tự của từ trong câu gốc */
  textOffset: number;
  length: number;
}

export interface TtsResponse {
  audioBase64: string;
  mimeType: string;
  durationMs: number;
  words: WordTiming[];
}

export interface PhonemeScore {
  phoneme: string;
  score: number;
}

/** Các loại lỗi Azure Pronunciation Assessment trả về cho từng từ. */
export type WordErrorType =
  | "None"
  | "Mispronunciation"
  | "Omission"
  | "Insertion"
  | "UnexpectedBreak"
  | "MissingBreak"
  | "Monotone";

export interface WordScore {
  word: string;
  accuracy: number;
  errorType: WordErrorType;
  phonemes: PhonemeScore[];
}

export interface ScoreBreakdown {
  /** Điểm tổng của câu (PronScore của Azure) */
  pronunciation: number;
  accuracy: number;
  fluency: number;
  completeness: number;
  /** null khi giọng đọc không hỗ trợ chấm ngữ điệu */
  prosody: number | null;
}

export interface AssessmentResult {
  scores: ScoreBreakdown;
  words: WordScore[];
  recognizedText: string;
  /** Bảng ký hiệu âm Azure dùng: IPA hoặc SAPI */
  phonemeAlphabet: "IPA" | "SAPI";
  assessedAt: string;
}

export interface SentenceProgress {
  attempts: number;
  best: AssessmentResult | null;
  latest: AssessmentResult | null;
}

export type FeedbackSource = "openai" | "claude" | "rules";

export interface SessionFeedback {
  overview: string;
  tip: string;
  /** Ai viết nhận xét. Bài cũ không có trường này: là Claude. "rules": tự sinh khi chưa cấu hình AI */
  source?: FeedbackSource;
}

export interface PracticeSession {
  id: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  passage: string;
  accent: AccentId;
  /** Với bài tải file: giọng Azure dùng khi bấm nghe phát âm một từ ở màn tổng kết */
  voiceId: string;
  /** Bài cũ trước khi có tính năng tải file không có trường này: coi như "tts" */
  audioSource?: AudioSource;
  upload?: UploadedAudioInfo | null;
  youtube?: YouTubeSourceInfo | null;
  sentences: Sentence[];
  progress: Record<string, SentenceProgress>;
  currentIndex: number;
  feedback: SessionFeedback | null;
  /** Điểm của "Luyện đọc cả bài" (đọc liền cả đoạn văn), lưu riêng với điểm từng câu */
  passageProgress?: SentenceProgress;
}

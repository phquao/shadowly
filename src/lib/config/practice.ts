/**
 * Hiện lựa chọn "Giọng AI" ở nút chọn nguồn audio (cần AZURE_SPEECH_KEY để tạo giọng đọc).
 * Đặt false để ẩn; link từ web học (/learn?passage=…) vẫn dùng Giọng AI dù cờ này tắt.
 */
export const SHOW_TTS_SOURCE = true;

export const PASSAGE_MAX_CHARS = 1000;
export const PASSAGE_MAX_SENTENCES = 15;
export const SENTENCE_MAX_CHARS = 300;

/** Bài tải file không tốn phí sinh audio nên cho phép dài hơn */
export const UPLOAD_MAX_BYTES = 25 * 1024 * 1024;
export const UPLOAD_MAX_DURATION_MS = 5 * 60_000;
export const UPLOAD_TRANSCRIPT_MAX_CHARS = 3000;
export const UPLOAD_MAX_SENTENCES = 30;
/** Video chỉ dùng để tách audio nên cho phép file lớn hơn; audio tách ra vẫn phải dưới UPLOAD_MAX_BYTES */
export const UPLOAD_VIDEO_MAX_BYTES = 200 * 1024 * 1024;
export const UPLOAD_ACCEPT =
  "audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/webm,audio/ogg,video/mp4,video/quicktime,video/webm,.mp3,.m4a,.wav,.mp4,.mov";

/** Số câu tối đa của mọi loại bài (dùng để kiểm tra dữ liệu gửi lên server) */
export const MAX_SENTENCES = Math.max(PASSAGE_MAX_SENTENCES, UPLOAD_MAX_SENTENCES);

/** Dưới ngưỡng này app gợi ý "Thử lại nhé" */
export const RETRY_THRESHOLD = 70;

/** Từ/âm có điểm dưới ngưỡng này bị coi là phát âm sai */
export const WEAK_SCORE_THRESHOLD = 60;
/** Từ 70 điểm trở lên coi là đọc đúng → tô xanh (từng từ, vòng điểm, huy hiệu điểm). */
export const GOOD_SCORE_THRESHOLD = 70;

/** Đoạn văn dài hơn số câu này thì section "Toàn bộ đoạn văn" mặc định thu gọn */
export const OVERVIEW_COLLAPSE_AFTER = 5;

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25] as const;

export const MAX_RECORDING_MS = 30_000;
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

/** Tốc độ của nút rùa khi nghe riêng một từ. */
export const SLOW_WORD_RATE = 0.75;

/** "Luyện đọc cả bài": đọc liền cả đoạn văn trong một lần ghi âm. */
export const PASSAGE_PRACTICE_MAX_CHARS = 1000;
export const PASSAGE_RECORDING_MS = 120_000;
/** WAV 16 kHz mono 2 phút nặng khoảng 3,8 MB */
export const PASSAGE_UPLOAD_BYTES = 4.5 * 1024 * 1024;

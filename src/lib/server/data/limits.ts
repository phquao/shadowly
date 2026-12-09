/** Giới hạn dữ liệu đồng bộ (mỗi request) */
export const MAX_SESSION_JSON = 1_000_000;
export const MAX_DOC_JSON = 2_000_000;
/** Số bài luyện tối đa trả về khi đồng bộ */
export const MAX_SYNC_SESSIONS = 200;
/** Các tài liệu được phép lưu theo tài khoản */
export const DOC_KEYS = ["current", "savedWords", "learn"] as const;
export type DocKey = (typeof DOC_KEYS)[number];
/** Giống UPLOAD_MAX_BYTES ở phía trình duyệt */
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
/** id do trình duyệt tạo (crypto.randomUUID hoặc tương tự) */
export const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;

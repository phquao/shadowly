-- Đếm mức dùng Azure Speech theo tháng (UTC) để chặn trước khi vượt gói miễn phí F0.
CREATE TABLE IF NOT EXISTS azure_usage (
  month TEXT PRIMARY KEY,            -- "YYYY-MM"
  stt_seconds INTEGER NOT NULL DEFAULT 0,
  stt_requests INTEGER NOT NULL DEFAULT 0,
  tts_chars INTEGER NOT NULL DEFAULT 0,
  tts_requests INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0
);

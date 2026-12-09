-- Tài khoản: chỉ tạo bằng lệnh `npm run user:create`. Mật khẩu băm scrypt, không lưu dạng chữ.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  -- Tăng mỗi lần đổi mật khẩu: phiên đăng nhập cũ ở máy khác hết hiệu lực
  password_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Đếm số lần sai mật khẩu theo tên đăng nhập để tạm khoá
CREATE TABLE IF NOT EXISTS login_attempts (
  username TEXT PRIMARY KEY COLLATE NOCASE,
  failed_count INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  updated_at TEXT NOT NULL
);

-- Bài luyện: lưu nguyên JSON của PracticeSession
CREATE TABLE IF NOT EXISTS practice_sessions (
  user_id TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX IF NOT EXISTS practice_sessions_user_updated ON practice_sessions (user_id, updated_at DESC);

-- Tài liệu theo tài khoản: bài đang luyện, từ đã lưu, tiến độ Lộ trình học
CREATE TABLE IF NOT EXISTS user_docs (
  user_id TEXT NOT NULL,
  key TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, key)
);

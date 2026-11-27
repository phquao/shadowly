import { audioStore } from "@/lib/storage/audio-store";
import type { PracticeSession } from "@/lib/types";

/**
 * Nơi lưu các bài luyện. Bản MVP lưu trên trình duyệt (localStorage).
 * Khi có đăng nhập và database, chỉ cần viết thêm một implementation gọi API
 * (ví dụ Supabase) và đổi `practiceRepository` bên dưới; UI và store không phải sửa.
 */
export interface PracticeRepository {
  list(): Promise<PracticeSession[]>;
  get(id: string): Promise<PracticeSession | null>;
  save(session: PracticeSession): Promise<void>;
  getCurrentId(): Promise<string | null>;
  setCurrentId(id: string | null): Promise<void>;
}

const SESSIONS_KEY = "shadowly:sessions";
const CURRENT_KEY = "shadowly:current";
const MAX_SESSIONS = 30;

function readSessions(): Record<string, PracticeSession> {
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PracticeSession>) : {};
  } catch {
    return {};
  }
}

function writeSessions(sessions: Record<string, PracticeSession>) {
  const sorted = Object.values(sessions).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const newest = sorted.slice(0, MAX_SESSIONS);
  // Bài cũ bị loại khỏi lịch sử thì xoá luôn file audio đã tải lên
  for (const dropped of sorted.slice(MAX_SESSIONS)) {
    if (dropped.audioSource === "upload") void audioStore.remove(dropped.id).catch(() => undefined);
  }
  try {
    window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(Object.fromEntries(newest.map((s) => [s.id, s]))));
  } catch {
    // Trình duyệt chặn hoặc hết dung lượng: bài luyện vẫn chạy, chỉ không lưu được.
  }
}

export const localPracticeRepository: PracticeRepository = {
  async list() {
    return Object.values(readSessions()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async get(id) {
    return readSessions()[id] ?? null;
  },
  async save(session) {
    writeSessions({ ...readSessions(), [session.id]: session });
  },
  async getCurrentId() {
    try {
      return window.localStorage.getItem(CURRENT_KEY);
    } catch {
      return null;
    }
  },
  async setCurrentId(id) {
    try {
      if (id) window.localStorage.setItem(CURRENT_KEY, id);
      else window.localStorage.removeItem(CURRENT_KEY);
    } catch {
      // bỏ qua, xem ghi chú ở writeSessions
    }
  },
};

export const practiceRepository: PracticeRepository = localPracticeRepository;

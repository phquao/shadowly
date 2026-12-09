import { enqueue, readLocalSessions, ready, setDocMeta, STORAGE_KEYS, writeLocalSessions } from "@/lib/sync/engine";
import type { PracticeSession } from "@/lib/types";

/**
 * Nơi lưu các bài luyện. UI và store chỉ dùng interface này.
 */
export interface PracticeRepository {
  list(): Promise<PracticeSession[]>;
  get(id: string): Promise<PracticeSession | null>;
  save(session: PracticeSession): Promise<void>;
  getCurrentId(): Promise<string | null>;
  setCurrentId(id: string | null): Promise<void>;
}

/**
 * Lưu trên trình duyệt (để chạy nhanh và khi mất mạng) và đồng bộ với tài khoản:
 * đọc thì chờ kéo dữ liệu tài khoản về (tối đa vài giây), ghi thì xếp vào hàng đợi gửi lên.
 */
export const practiceRepository: PracticeRepository = {
  async list() {
    await ready();
    return Object.values(readLocalSessions()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async get(id) {
    await ready();
    return readLocalSessions()[id] ?? null;
  },
  async save(session) {
    writeLocalSessions({ ...readLocalSessions(), [session.id]: session });
    enqueue({ kind: "session", id: session.id });
  },
  async getCurrentId() {
    await ready();
    try {
      return window.localStorage.getItem(STORAGE_KEYS.current);
    } catch {
      return null;
    }
  },
  async setCurrentId(id) {
    try {
      if (id) window.localStorage.setItem(STORAGE_KEYS.current, id);
      else window.localStorage.removeItem(STORAGE_KEYS.current);
    } catch {
      // Trình duyệt chặn bộ nhớ: vẫn chạy được trong phiên này.
    }
    if (!id) return;
    setDocMeta("current", new Date().toISOString());
    enqueue({ kind: "doc", id: "current" });
  },
};

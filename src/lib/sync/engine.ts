"use client";

import { create } from "zustand";
import { audioStore } from "@/lib/storage/audio-store";
import type { PracticeSession } from "@/lib/types";

/**
 * Đồng bộ dữ liệu trên trình duyệt với tài khoản (Cloudflare D1 + R2).
 *
 * - Ghi: mọi thay đổi ghi vào localStorage/IndexedDB trước (app vẫn chạy khi mất mạng),
 *   rồi xếp vào hàng đợi `shadowly:syncQueue` để gửi lên. Lỗi mạng thì thử lại sau.
 * - Đọc: mỗi lần mở trang kéo dữ liệu tài khoản về một lần và trộn vào máy (bản mới hơn thắng).
 * - Dữ liệu có từ trước khi có tài khoản chỉ gửi lên khi người dùng bấm "Chuyển lên tài khoản".
 */

export const STORAGE_KEYS = {
  sessions: "shadowly:sessions",
  current: "shadowly:current",
  savedWords: "shadowly:savedWords",
  learn: "efpd:state",
  learnMeta: "efpd:syncMeta",
  queue: "shadowly:syncQueue",
  docMeta: "shadowly:docMeta",
} as const;

/** Số bài luyện giữ trên máy (trên tài khoản giữ nhiều hơn) */
export const MAX_LOCAL_SESSIONS = 30;

export type DocKey = "current" | "savedWords" | "learn";
export type SyncItem = { kind: "session"; id: string } | { kind: "audio"; id: string } | { kind: "doc"; id: DocKey };

type SyncState = "idle" | "syncing" | "offline" | "error" | "signedOut";

export const useSyncStore = create<{ state: SyncState; pending: number; message: string | null }>(() => ({
  state: "idle",
  pending: 0,
  message: null,
}));

const browser = () => typeof window !== "undefined";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Hết chỗ hoặc bị chặn: vẫn chạy được trong phiên này.
  }
}

/* ───────── Thời điểm sửa của từng tài liệu trên máy ───────── */

export function getDocMeta(key: DocKey): string | null {
  if (key === "learn") return readJson<{ updatedAt?: string }>(STORAGE_KEYS.learnMeta, {}).updatedAt ?? null;
  return readJson<Record<string, string>>(STORAGE_KEYS.docMeta, {})[key] ?? null;
}

export function setDocMeta(key: DocKey, updatedAt: string) {
  if (key === "learn") return writeJson(STORAGE_KEYS.learnMeta, { updatedAt });
  writeJson(STORAGE_KEYS.docMeta, { ...readJson<Record<string, string>>(STORAGE_KEYS.docMeta, {}), [key]: updatedAt });
}

/** Đọc và ghi nội dung tài liệu trên máy */
const docs: Record<DocKey, { read: () => unknown; write: (data: unknown) => void }> = {
  current: {
    read: () => {
      try {
        return window.localStorage.getItem(STORAGE_KEYS.current);
      } catch {
        return null;
      }
    },
    write: (data) => {
      try {
        if (typeof data === "string") window.localStorage.setItem(STORAGE_KEYS.current, data);
      } catch {
        // bỏ qua
      }
    },
  },
  savedWords: {
    read: () => readJson<unknown[] | null>(STORAGE_KEYS.savedWords, null),
    write: (data) => Array.isArray(data) && writeJson(STORAGE_KEYS.savedWords, data),
  },
  learn: {
    read: () => readJson<unknown>(STORAGE_KEYS.learn, null),
    write: (data) => data && typeof data === "object" && writeJson(STORAGE_KEYS.learn, data),
  },
};

/** Báo cho các màn đang mở biết tài liệu vừa được thay bằng bản từ tài khoản */
export const DOC_EVENT = "shadowly:doc-updated";

function applyDoc(key: DocKey, data: unknown, updatedAt: string) {
  docs[key].write(data);
  setDocMeta(key, updatedAt);
  window.dispatchEvent(new CustomEvent(DOC_EVENT, { detail: { key } }));
}

/* ───────── Bài luyện trên máy ───────── */

export function readLocalSessions(): Record<string, PracticeSession> {
  return readJson<Record<string, PracticeSession>>(STORAGE_KEYS.sessions, {});
}

export function writeLocalSessions(sessions: Record<string, PracticeSession>) {
  const sorted = Object.values(sessions).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  // Bài cũ ra khỏi máy thì xoá file audio trên máy; bản trên tài khoản vẫn còn.
  for (const dropped of sorted.slice(MAX_LOCAL_SESSIONS)) {
    if (dropped.audioSource === "upload") void audioStore.remove(dropped.id).catch(() => undefined);
  }
  writeJson(STORAGE_KEYS.sessions, Object.fromEntries(sorted.slice(0, MAX_LOCAL_SESSIONS).map((s) => [s.id, s])));
}

/* ───────── Gọi API ───────── */

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok) throw new HttpError(response.status, body?.error ?? `HTTP ${response.status}`);
  return body as T;
}

/* ───────── Hàng đợi gửi lên ───────── */

const readQueue = () => readJson<SyncItem[]>(STORAGE_KEYS.queue, []);
const sameItem = (a: SyncItem, b: SyncItem) => a.kind === b.kind && a.id === b.id;

function writeQueue(queue: SyncItem[]) {
  writeJson(STORAGE_KEYS.queue, queue);
  useSyncStore.setState({ pending: queue.length });
}

let flushTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;
const RETRY_MS = 30_000;

/** Xếp một thay đổi vào hàng đợi và gửi lên sau giây lát (gộp nhiều lần sửa liên tiếp). */
export function enqueue(...items: SyncItem[]) {
  if (!browser()) return;
  const queue = readQueue();
  for (const item of items) if (!queue.some((q) => sameItem(q, item))) queue.push(item);
  writeQueue(queue);
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => void flush(), 1500);
}

async function pushAudio(id: string) {
  const blob = await audioStore.get(id);
  if (!blob) return; // File không còn trên máy: không có gì để gửi.
  const prepared = await api<{ exists?: boolean; uploadUrl?: string }>(`/api/data/audio/${id}`, {
    method: "POST",
    body: JSON.stringify({ size: blob.size, type: blob.type || "audio/mpeg" }),
  });
  if (prepared.exists || !prepared.uploadUrl) return;
  const response = await fetch(prepared.uploadUrl, {
    method: "PUT",
    body: blob,
    headers: { "Content-Type": blob.type || "audio/mpeg" },
  });
  if (!response.ok) throw new HttpError(response.status, `Tải file lên R2 lỗi (HTTP ${response.status})`);
}

async function pushItem(item: SyncItem) {
  if (item.kind === "session") {
    const session = readLocalSessions()[item.id];
    if (!session) return;
    await api(`/api/data/sessions/${item.id}`, { method: "PUT", body: JSON.stringify(session) });
  } else if (item.kind === "audio") {
    await pushAudio(item.id);
  } else {
    const data = docs[item.id].read();
    const updatedAt = getDocMeta(item.id);
    if (data === null || !updatedAt) return;
    await api(`/api/data/docs/${item.id}`, { method: "PUT", body: JSON.stringify({ data, updatedAt }) });
  }
}

/** Gửi hết hàng đợi. Lỗi mạng hoặc máy chủ: dừng, giữ hàng đợi, thử lại sau. */
export function flush(onProgress?: (done: number, total: number) => void): Promise<void> {
  if (!browser()) return Promise.resolve();
  if (flushing) return flushing;
  flushing = (async () => {
    const total = readQueue().length;
    let done = 0;
    if (total === 0) {
      useSyncStore.setState({ state: "idle", message: null });
      return;
    }
    useSyncStore.setState({ state: "syncing", message: null });
    for (const item of readQueue()) {
      try {
        await pushItem(item);
      } catch (error) {
        const status = error instanceof HttpError ? error.status : 0;
        if (status === 401) {
          useSyncStore.setState({ state: "signedOut", message: "Phiên đăng nhập đã hết. Đăng nhập lại để lưu lên tài khoản." });
          return;
        }
        // Lỗi dữ liệu (4xx) thì bỏ mục đó để không kẹt cả hàng đợi; lỗi mạng/máy chủ thì thử lại sau.
        if (status >= 400 && status < 500) {
          console.warn("Bỏ qua mục đồng bộ lỗi:", item, error);
        } else {
          useSyncStore.setState({
            state: navigator.onLine === false || status === 0 ? "offline" : "error",
            message: error instanceof Error ? error.message : null,
          });
          scheduleRetry();
          return;
        }
      }
      writeQueue(readQueue().filter((q) => !sameItem(q, item)));
      onProgress?.(++done, total);
    }
    useSyncStore.setState({ state: "idle", message: null });
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

function scheduleRetry() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => void flush(), RETRY_MS);
}

/* ───────── Kéo dữ liệu tài khoản về ───────── */

export interface PullResult {
  ok: boolean;
  /** Id bài luyện đang có trên tài khoản */
  remoteSessionIds: Set<string>;
  remoteDocs: Partial<Record<DocKey, { data: unknown; updatedAt: string } | null>>;
}

/** Máy chưa từng đồng bộ tài liệu này mà vẫn có dữ liệu riêng: để thẻ "Chuyển lên tài khoản" xử lý. */
function hasLocalOnly(key: DocKey): boolean {
  if (getDocMeta(key)) return false;
  const data = docs[key].read();
  if (key === "savedWords") return Array.isArray(data) && data.length > 0;
  if (key === "learn") return learnProgress(data) > 0;
  return false;
}

/** Mức tiến độ của state web học, để chọn bản giữ lại khi hai bên khác nhau */
export function learnProgress(state: unknown): number {
  if (!state || typeof state !== "object") return 0;
  const s = state as { activeDays?: unknown[]; lessons?: Record<string, unknown> };
  return (s.activeDays?.length ?? 0) + Object.keys(s.lessons ?? {}).length;
}

async function pull(): Promise<PullResult> {
  const result: PullResult = { ok: false, remoteSessionIds: new Set(), remoteDocs: {} };
  const { sessions } = await api<{ sessions: PracticeSession[] }>("/api/data/sessions");
  const local = readLocalSessions();
  let changed = false;
  for (const remote of sessions) {
    result.remoteSessionIds.add(remote.id);
    const mine = local[remote.id];
    if (!mine || remote.updatedAt > mine.updatedAt) {
      local[remote.id] = remote;
      changed = true;
    }
  }
  if (changed) writeLocalSessions(local);

  for (const key of ["current", "savedWords"] as const) {
    const doc = await api<{ data: unknown; updatedAt: string | null }>(`/api/data/docs/${key}`);
    result.remoteDocs[key] = doc.updatedAt ? { data: doc.data, updatedAt: doc.updatedAt } : null;
    if (!doc.updatedAt) continue;
    const mine = getDocMeta(key);
    if (hasLocalOnly(key)) continue;
    if (!mine || doc.updatedAt > mine) applyDoc(key, doc.data, doc.updatedAt);
  }
  result.ok = true;
  return result;
}

let pulled: Promise<PullResult> | null = null;

/** Kéo dữ liệu tài khoản về một lần mỗi lần mở trang (chờ tối đa vài giây rồi dùng dữ liệu trên máy). */
export function ready(timeoutMs = 5000): Promise<PullResult | null> {
  if (!browser()) return Promise.resolve(null);
  pulled ??= pull().catch((error) => {
    const status = error instanceof HttpError ? error.status : 0;
    useSyncStore.setState(
      status === 401
        ? { state: "signedOut", message: null }
        : { state: navigator.onLine === false ? "offline" : "error", message: "Chưa tải được dữ liệu từ tài khoản." },
    );
    pulled = null; // lần sau thử lại
    return { ok: false, remoteSessionIds: new Set<string>(), remoteDocs: {} };
  });
  const current = pulled;
  return Promise.race([current, new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))]);
}

/** Kết quả lần kéo gần nhất (chờ xong hẳn, không giới hạn thời gian) */
export const pullResult = () => ready(60_000);

if (browser()) {
  useSyncStore.setState({ pending: readQueue().length });
  window.addEventListener("online", () => void flush());
  // Mở trang mà còn mục chưa gửi (lần trước mất mạng): gửi tiếp.
  setTimeout(() => {
    if (readQueue().length) void flush();
  }, 2000);
}

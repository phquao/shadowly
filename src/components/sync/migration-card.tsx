"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { audioStore } from "@/lib/storage/audio-store";
import {
  enqueue,
  flush,
  getDocMeta,
  learnProgress,
  pullResult,
  readLocalSessions,
  setDocMeta,
  STORAGE_KEYS,
  type SyncItem,
} from "@/lib/sync/engine";
import { normalizeWord, type SavedWord } from "@/store/saved-words-store";

const LATER_KEY = "shadowly:migrateLater";
const doneKey = (userId: string) => `shadowly:migrated:${userId}`;

interface Plan {
  userId: string;
  sessionIds: string[];
  audioIds: string[];
  audioBytes: number;
  savedWords: SavedWord[];
  learn: unknown;
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Dữ liệu trên trình duyệt này chưa có trong tài khoản (null khi không có gì cần chuyển). */
async function buildPlan(): Promise<Plan | null> {
  const session = await fetch("/api/auth/session", { credentials: "same-origin" }).then((r) => r.json());
  const userId: string | undefined = session?.user?.id;
  if (!userId || localStorage.getItem(doneKey(userId))) return null;

  const pulled = await pullResult();
  if (!pulled?.ok) return null;

  const sessions = Object.values(readLocalSessions()).filter((s) => !pulled.remoteSessionIds.has(s.id));
  const audioIds: string[] = [];
  let audioBytes = 0;
  for (const s of sessions) {
    if (s.audioSource !== "upload") continue;
    const blob = await audioStore.get(s.id).catch(() => null);
    if (blob) {
      audioIds.push(s.id);
      audioBytes += blob.size;
    }
  }
  const savedWords = getDocMeta("savedWords") ? [] : (readJson<SavedWord[]>(STORAGE_KEYS.savedWords) ?? []);
  const learn = getDocMeta("learn") ? null : readJson<unknown>(STORAGE_KEYS.learn);

  const plan = {
    userId,
    sessionIds: sessions.map((s) => s.id),
    audioIds,
    audioBytes,
    savedWords,
    learn: learnProgress(learn) > 0 ? learn : null,
  };
  if (!plan.sessionIds.length && !plan.savedWords.length && !plan.learn) {
    localStorage.setItem(doneKey(userId), new Date().toISOString());
    return null;
  }
  return plan;
}

/** Gộp từ đã lưu trên máy với bản trên tài khoản (trùng từ thì giữ lần lưu mới hơn). */
async function mergeSavedWords(local: SavedWord[]) {
  const remote = await fetch("/api/data/docs/savedWords", { credentials: "same-origin" }).then((r) => r.json());
  const merged = new Map<string, SavedWord>();
  for (const word of [...(Array.isArray(remote?.data) ? (remote.data as SavedWord[]) : []), ...local]) {
    const key = normalizeWord(word.word);
    const existing = merged.get(key);
    if (!existing || word.savedAt > existing.savedAt) merged.set(key, word);
  }
  const words = [...merged.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  localStorage.setItem(STORAGE_KEYS.savedWords, JSON.stringify(words));
  setDocMeta("savedWords", new Date().toISOString());
}

/** Tiến độ Lộ trình học: giữ bản có nhiều tiến độ hơn giữa máy này và tài khoản. */
async function mergeLearn(local: unknown): Promise<boolean> {
  const remote = await fetch("/api/data/docs/learn", { credentials: "same-origin" }).then((r) => r.json());
  if (remote?.updatedAt && learnProgress(remote.data) >= learnProgress(local)) {
    localStorage.setItem(STORAGE_KEYS.learn, JSON.stringify(remote.data));
    setDocMeta("learn", remote.updatedAt);
    return false;
  }
  setDocMeta("learn", new Date().toISOString());
  return true;
}

const formatMb = (bytes: number) => `${Math.max(0.1, bytes / 1024 / 1024).toFixed(1)} MB`;

/** Thẻ ở Home: chuyển dữ liệu có từ trước khi có tài khoản lên tài khoản. Không xoá gì trên máy. */
export function MigrationCard() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");

  useEffect(() => {
    if (sessionStorage.getItem(LATER_KEY)) return;
    let cancelled = false;
    buildPlan()
      .then((result) => !cancelled && setPlan(result))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!plan) return null;

  async function migrate() {
    if (!plan) return;
    setStatus("running");
    try {
      const items: SyncItem[] = [
        ...plan.sessionIds.map((id) => ({ kind: "session" as const, id })),
        ...plan.audioIds.map((id) => ({ kind: "audio" as const, id })),
      ];
      if (plan.savedWords.length) {
        await mergeSavedWords(plan.savedWords);
        items.push({ kind: "doc", id: "savedWords" });
      }
      if (plan.learn && (await mergeLearn(plan.learn))) items.push({ kind: "doc", id: "learn" });
      enqueue(...items);
      setProgress({ done: 0, total: items.length });
      await flush((done, total) => setProgress({ done, total }));
      const left = JSON.parse(localStorage.getItem(STORAGE_KEYS.queue) ?? "[]") as unknown[];
      if (left.length) throw new Error("not finished");
      localStorage.setItem(doneKey(plan.userId), new Date().toISOString());
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  function later() {
    sessionStorage.setItem(LATER_KEY, "1");
    setPlan(null);
  }

  const parts = [
    plan.sessionIds.length > 0 && `${plan.sessionIds.length} bài luyện, kèm điểm`,
    plan.savedWords.length > 0 && `${plan.savedWords.length} từ đã lưu`,
    plan.audioIds.length > 0 && `${plan.audioIds.length} file audio tải lên (${formatMb(plan.audioBytes)})`,
    plan.learn !== null && "Tiến độ Lộ trình học",
  ].filter(Boolean) as string[];
  const percent = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <Card className="flex flex-col gap-3 border-[1.5px] border-lavender-400" aria-live="polite">
      <div className="flex items-center gap-2">
        <Icon name={status === "done" ? "check" : "upload"} size={20} className="shrink-0 text-lavender-600" />
        <h2 className="text-[15px] font-extrabold">
          {status === "done" ? "Đã chuyển lên tài khoản" : "Chuyển dữ liệu lên tài khoản"}
        </h2>
      </div>

      {status === "done" ? (
        <>
          <p className="text-sm text-ink-soft">Đăng nhập trên máy khác sẽ thấy đủ dữ liệu. Bản trên máy này vẫn giữ nguyên.</p>
          <Button variant="outline" onClick={() => setPlan(null)}>
            Đóng
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-ink-soft">Trình duyệt này đang có dữ liệu chưa lưu vào tài khoản:</p>
          <ul className="flex list-disc flex-col gap-0.5 pl-5 text-sm">
            {parts.map((part) => (
              <li key={part}>{part}</li>
            ))}
          </ul>
          {status === "running" && progress && (
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-ink-soft">
                <span>
                  Đang chuyển… {progress.done}/{progress.total}
                </span>
                <span>{percent}%</span>
              </div>
              <div className="h-2 rounded-full bg-lavender-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-2 rounded-full bg-lavender-600 transition-[width]" style={{ width: `${percent}%` }} />
              </div>
            </div>
          )}
          {status === "error" && (
            <p className="text-xs font-semibold text-peach-900">
              Chưa chuyển xong (mạng hoặc máy chủ lỗi). Phần đã chuyển vẫn giữ, bấm để thử tiếp nhé.
            </p>
          )}
          <Button onClick={migrate} disabled={status === "running"} block>
            {status === "running" ? "Đang chuyển…" : status === "error" ? "Thử tiếp" : "Chuyển lên tài khoản"}
          </Button>
          {status !== "running" && (
            <button
              type="button"
              onClick={later}
              className="h-10 self-center rounded-xl px-3 text-[13px] font-bold text-lavender-800 focus-visible:outline-2 focus-visible:outline-lavender-600"
            >
              Để sau
            </button>
          )}
        </>
      )}
    </Card>
  );
}

import type { TimedWord } from "@/lib/split/types";

export interface WhisperWorkerRequest {
  /** PCM mono 16 kHz */
  audio: Float32Array;
}

export type WhisperWorkerResponse =
  | { type: "progress"; loaded: number; total: number }
  | { type: "stage"; stage: "transcribing" }
  | { type: "result"; words: TimedWord[] }
  | { type: "error"; message: string };

export type WhisperProgress =
  | { stage: "loading"; loaded: number; total: number }
  | { stage: "transcribing" };

/** Giữ một worker duy nhất để mô hình chỉ nạp một lần mỗi phiên. */
let worker: Worker | null = null;

function getWorker(): Worker {
  worker ??= new Worker(new URL("../../workers/whisper.worker.ts", import.meta.url), { type: "module" });
  return worker;
}

export function transcribeInBrowser(
  samples: Float32Array,
  onProgress: (progress: WhisperProgress) => void,
  signal?: AbortSignal,
): Promise<TimedWord[]> {
  const current = getWorker();
  onProgress({ stage: "loading", loaded: 0, total: 0 });

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      current.removeEventListener("message", onMessage);
      signal?.removeEventListener("abort", onAbort);
    };
    const onAbort = () => {
      cleanup();
      current.terminate();
      worker = null;
      reject(new DOMException("Đã huỷ", "AbortError"));
    };
    const onMessage = (event: MessageEvent<WhisperWorkerResponse>) => {
      const message = event.data;
      if (message.type === "progress") onProgress({ stage: "loading", loaded: message.loaded, total: message.total });
      else if (message.type === "stage") onProgress({ stage: "transcribing" });
      else {
        cleanup();
        if (message.type === "result") resolve(message.words);
        else reject(new Error(`AI trên máy không nhận dạng được: ${message.message}`));
      }
    };

    signal?.addEventListener("abort", onAbort);
    current.addEventListener("message", onMessage);
    // Gửi bản sao để vẫn giữ mảng gốc vẽ sóng âm
    const copy = samples.slice();
    current.postMessage({ audio: copy } satisfies WhisperWorkerRequest, [copy.buffer]);
  });
}

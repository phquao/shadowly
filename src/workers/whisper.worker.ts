/// <reference lib="webworker" />
import { pipeline, type ProgressInfo } from "@huggingface/transformers";
import type { WhisperWorkerRequest, WhisperWorkerResponse } from "@/lib/split/whisper-client";

/**
 * Chạy Whisper ngay trên trình duyệt (WebAssembly), trong Web Worker để giao diện không bị đứng.
 * Bản "_timestamped" có sẵn dữ liệu để lấy mốc thời gian từng từ.
 * Bản nén q8 tổng khoảng 77 MB, tải một lần rồi trình duyệt lưu cache.
 */
const MODEL_ID = "onnx-community/whisper-base.en_timestamped";

type Transcriber = (
  audio: Float32Array,
  options: Record<string, unknown>,
) => Promise<{ text: string; chunks?: { text: string; timestamp: [number, number | null] }[] }>;

let transcriber: Promise<Transcriber> | null = null;

const post = (message: WhisperWorkerResponse) => self.postMessage(message);

function load(): Promise<Transcriber> {
  transcriber ??= pipeline("automatic-speech-recognition", MODEL_ID, {
    dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
    device: "wasm",
    progress_callback: (info: ProgressInfo) => {
      if (info.status === "progress_total") post({ type: "progress", loaded: info.loaded, total: info.total });
    },
  }) as unknown as Promise<Transcriber>;
  return transcriber;
}

self.onmessage = async (event: MessageEvent<WhisperWorkerRequest>) => {
  try {
    const transcribe = await load();
    post({ type: "stage", stage: "transcribing" });
    const output = await transcribe(event.data.audio, {
      return_timestamps: "word",
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    post({
      type: "result",
      words: (output.chunks ?? []).map((chunk) => ({
        text: chunk.text,
        startMs: chunk.timestamp[0] * 1000,
        endMs: (chunk.timestamp[1] ?? chunk.timestamp[0]) * 1000,
      })),
    });
  } catch (error) {
    transcriber = null;
    post({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};

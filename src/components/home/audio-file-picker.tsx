"use client";

import clsx from "clsx";
import { useRef, useState, type DragEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import { useAudioPlayer } from "@/hooks/use-audio-player";
import { extractAudioFromVideo, isVideoFile } from "@/lib/audio/extract";
import { UPLOAD_ACCEPT, UPLOAD_MAX_BYTES, UPLOAD_MAX_DURATION_MS, UPLOAD_VIDEO_MAX_BYTES } from "@/lib/config/practice";
import { formatBytes, formatDuration } from "@/lib/format";

export interface PickedAudio {
  file: File;
  url: string;
  durationMs: number;
  /** Tên file video gốc nếu audio được tách từ video */
  extractedFrom?: string;
}

const MAX_MINUTES = UPLOAD_MAX_DURATION_MS / 60_000;
const AUDIO_EXTENSION = /\.(mp3|m4a|mp4|aac|wav|webm|ogg|oga)$/i;

function readDuration(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.onloadedmetadata = () => resolve(audio.duration * 1000);
    audio.onerror = () => reject(new Error("Trình duyệt không đọc được file này. Hãy thử file MP3, M4A hoặc WAV."));
    audio.src = url;
  });
}

async function fromVideo(video: File): Promise<PickedAudio> {
  if (video.size > UPLOAD_VIDEO_MAX_BYTES) throw new Error(`Video lớn hơn ${formatBytes(UPLOAD_VIDEO_MAX_BYTES)}.`);
  const { file, durationMs } = await extractAudioFromVideo(video, UPLOAD_MAX_DURATION_MS);
  return { file, url: URL.createObjectURL(file), durationMs, extractedFrom: video.name };
}

async function inspect(file: File): Promise<PickedAudio> {
  if (isVideoFile(file)) return fromVideo(file);
  if (!file.type.startsWith("audio/") && !AUDIO_EXTENSION.test(file.name)) {
    throw new Error("Chỉ nhận file audio (MP3, M4A, WAV) hoặc video (MP4, MOV).");
  }
  if (file.size > UPLOAD_MAX_BYTES) throw new Error(`File lớn hơn ${formatBytes(UPLOAD_MAX_BYTES)}.`);
  const url = URL.createObjectURL(file);
  try {
    const durationMs = await readDuration(url);
    if (!Number.isFinite(durationMs) || durationMs <= 0) throw new Error("Không đọc được độ dài của file audio.");
    if (durationMs > UPLOAD_MAX_DURATION_MS) {
      throw new Error(`File dài hơn ${MAX_MINUTES} phút, hãy cắt ngắn bớt nhé.`);
    }
    return { file, url, durationMs };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

interface AudioFilePickerProps {
  value: PickedAudio | null;
  onChange: (value: PickedAudio) => void;
}

export function AudioFilePicker({ value, onChange }: AudioFilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [checking, setChecking] = useState<"audio" | "video" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const player = useAudioPlayer(value?.url ?? null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setChecking(isVideoFile(file) ? "video" : "audio");
    try {
      player.pause();
      onChange(await inspect(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không mở được file này.");
    } finally {
      setChecking(null);
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void pick(event.dataTransfer.files[0]);
  }

  const openPicker = () => inputRef.current?.click();

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-bold">File audio hoặc video</span>
      <input
        ref={inputRef}
        type="file"
        accept={UPLOAD_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {value ? (
        <div className="flex items-center gap-3 rounded-[20px] bg-surface p-3">
          <button
            type="button"
            onClick={player.toggle}
            aria-label={player.playing ? "Tạm dừng" : "Nghe file"}
            className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-sky-100 text-sky-800 hover:brightness-[0.97]"
          >
            <Icon name={player.playing ? "pause" : "play"} size={16} strokeWidth={2.6} />
          </button>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-sm font-bold">{value.file.name}</span>
            <span className="truncate text-xs text-ink-muted">
              {player.playing ? `${formatDuration(player.currentMs)} / ` : ""}
              {formatDuration(value.durationMs)} ·{" "}
              {value.extractedFrom ? `đã tách audio từ ${value.extractedFrom}` : formatBytes(value.file.size)}
            </span>
          </div>
          <button
            type="button"
            onClick={openPicker}
            disabled={checking !== null}
            className="h-9 shrink-0 rounded-[10px] bg-lavender-50 px-3 text-[13px] font-bold text-lavender-800 hover:bg-lavender-100"
          >
            {checking ? <Spinner className="size-4" label="Đang kiểm tra file" /> : "Đổi file"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          disabled={checking !== null}
          className={clsx(
            "flex flex-col items-center gap-2 rounded-[20px] border-2 border-dashed px-4 py-7 text-center transition",
            dragging ? "border-lavender-600 bg-lavender-50" : "border-line bg-surface hover:border-lavender-400",
          )}
        >
          <span className="flex size-12 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-600">
            {checking ? <Spinner label="Đang kiểm tra file" /> : <Icon name="upload" />}
          </span>
          <span className="text-sm font-extrabold">
            {checking === "video" ? "Đang tách audio từ video…" : "Chọn file audio hoặc video"}
          </span>
          <span className="text-xs text-ink-muted">hoặc kéo thả file vào đây</span>
        </button>
      )}

      {checking === "video" ? (
        <span role="status" className="text-xs font-semibold text-lavender-800">
          Đang tách audio từ video, đợi vài giây nhé…
        </span>
      ) : error ? (
        <span role="alert" className="text-xs font-semibold text-peach-900">
          {error}
        </span>
      ) : (
        <span className="text-xs text-ink-muted">
          MP3, M4A, WAV, MP4, MOV · tối đa {MAX_MINUTES} phút · video tự tách lấy audio
        </span>
      )}
    </div>
  );
}

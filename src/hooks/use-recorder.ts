"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_RECORDING_MS } from "@/lib/config/practice";

export type RecorderState = "idle" | "requesting" | "recording";

/** Ghi âm bằng MediaRecorder, tự dừng sau `maxMs` (mặc định MAX_RECORDING_MS). */
export function useRecorder(onComplete: (recording: Blob) => void, maxMs = MAX_RECORDING_MS) {
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const discardRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  useEffect(() => {
    discardRef.current = false;
    return () => {
      // Rời màn hình khi đang ghi: dừng mic và bỏ bản ghi.
      discardRef.current = true;
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    };
  }, []);

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Trình duyệt này chưa hỗ trợ ghi âm. Hãy dùng Chrome, Edge hoặc Safari bản mới.");
      return;
    }

    setState("requesting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      setState("idle");
      setError("Bạn cần cho phép dùng micro để ghi âm.");
      return;
    }

    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const timer = window.setTimeout(() => recorder.state === "recording" && recorder.stop(), maxMs);

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      window.clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
      recorderRef.current = null;
      if (discardRef.current) return;
      setState("idle");
      const recording = new Blob(chunks, { type: recorder.mimeType });
      if (recording.size > 0) onCompleteRef.current(recording);
    };

    recorderRef.current = recorder;
    recorder.start();
    setState("recording");
  }, [maxMs]);

  return { state, error, start, stop };
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Một đoạn trong file audio (ms tính từ đầu file). */
export interface AudioSegment {
  startMs: number;
  endMs: number;
}

/**
 * Điều khiển một file audio. Thời gian phát được cập nhật theo từng frame
 * để highlight karaoke mượt. Component dùng hook nên đặt `key` theo src
 * để trạng thái tự reset khi đổi câu.
 *
 * Khi có `segment`, chỉ phát trong đoạn đó: currentMs/durationMs tính theo đoạn
 * và tự dừng ở cuối đoạn (dùng cho audio user tải lên, mỗi câu là một đoạn của file).
 */
export function useAudioPlayer(src: string | null, playbackRate = 1, segment: AudioSegment | null = null) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const segmentRef = useRef<AudioSegment | null>(segment);
  const [playing, setPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [fileDurationMs, setFileDurationMs] = useState(0);

  const segStart = segment?.startMs;
  const segEnd = segment?.endMs;
  useEffect(() => {
    segmentRef.current = segStart !== undefined && segEnd !== undefined ? { startMs: segStart, endMs: segEnd } : null;
  }, [segStart, segEnd]);

  useEffect(() => {
    if (!src) return;
    const audio = new Audio(src);
    audio.preload = "auto";
    audioRef.current = audio;
    let frame = 0;

    const relative = () => audio.currentTime * 1000 - (segmentRef.current?.startMs ?? 0);
    const tick = () => {
      const seg = segmentRef.current;
      if (seg && audio.currentTime * 1000 >= seg.endMs) {
        audio.pause();
        return;
      }
      setCurrentMs(relative());
      frame = requestAnimationFrame(tick);
    };
    const onPlay = () => {
      setPlaying(true);
      frame = requestAnimationFrame(tick);
    };
    const onPause = () => {
      cancelAnimationFrame(frame);
      setPlaying(false);
      const seg = segmentRef.current;
      setCurrentMs(seg ? Math.min(relative(), seg.endMs - seg.startMs) : relative());
    };
    const onMeta = () => {
      if (Number.isFinite(audio.duration)) setFileDurationMs(audio.duration * 1000);
    };

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onPause);
    audio.addEventListener("loadedmetadata", onMeta);

    return () => {
      cancelAnimationFrame(frame);
      audio.pause();
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onPause);
      audio.removeEventListener("loadedmetadata", onMeta);
      audioRef.current = null;
    };
  }, [src]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate, src]);

  const seekToStart = useCallback((audio: HTMLAudioElement) => {
    audio.currentTime = (segmentRef.current?.startMs ?? 0) / 1000;
  }, []);

  const play = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const seg = segmentRef.current;
    const ms = audio.currentTime * 1000;
    if (audio.ended || (seg && (ms < seg.startMs || ms >= seg.endMs - 20))) seekToStart(audio);
    audio.play().catch(() => undefined);
  }, [seekToStart]);

  const pause = useCallback(() => audioRef.current?.pause(), []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) play();
    else audio.pause();
  }, [play]);

  const restart = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    seekToStart(audio);
    audio.play().catch(() => undefined);
  }, [seekToStart]);

  /** Tua tới `ms` (tính từ đầu đoạn nếu có `segment`); đang phát thì phát tiếp từ đó. */
  const seek = useCallback((ms: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const seg = segmentRef.current;
    const length = seg ? seg.endMs - seg.startMs : Number.isFinite(audio.duration) ? audio.duration * 1000 : 0;
    const target = Math.max(0, Math.min(ms, Math.max(0, length - 1)));
    audio.currentTime = ((seg?.startMs ?? 0) + target) / 1000;
    setCurrentMs(target);
  }, []);

  /** Phát từ đầu một đoạn khác mà không cần render lại (màn kiểm tra mốc cắt). */
  const playSegment = useCallback(
    (next: AudioSegment) => {
      segmentRef.current = next;
      setCurrentMs(0);
      restart();
    },
    [restart],
  );

  const durationMs = segment ? segment.endMs - segment.startMs : fileDurationMs;
  return { ready: Boolean(src), playing, currentMs, durationMs, play, pause, toggle, restart, seek, playSegment };
}

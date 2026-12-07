"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioSegment } from "@/hooks/use-audio-player";
import { YTState, type YTPlayer } from "@/lib/youtube/player";

/**
 * Điều khiển trình phát YouTube như useAudioPlayer (cùng giá trị trả về):
 * chỉ phát trong `segment`, tự dừng ở cuối đoạn, currentMs tính từ đầu đoạn.
 * Trình phát do <YouTubeFrame> tạo; hook chỉ điều khiển, không tạo iframe.
 */
export function useYouTubePlayer(player: YTPlayer | null, playbackRate = 1, segment: AudioSegment | null = null) {
  const segmentRef = useRef<AudioSegment | null>(segment);
  const [playing, setPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);

  const segStart = segment?.startMs;
  const segEnd = segment?.endMs;
  useEffect(() => {
    segmentRef.current = segStart !== undefined && segEnd !== undefined ? { startMs: segStart, endMs: segEnd } : null;
  }, [segStart, segEnd]);

  // YouTube không báo thời gian liên tục: đọc vị trí mỗi frame để karaoke chạy mượt và dừng đúng cuối câu.
  useEffect(() => {
    if (!player) return;
    let frame = 0;
    const tick = () => {
      const seg = segmentRef.current;
      const state = player.getPlayerState();
      const ms = player.getCurrentTime() * 1000;
      const isPlaying = state === YTState.Playing || state === YTState.Buffering;
      if (isPlaying && seg && ms >= seg.endMs) player.pauseVideo();
      setPlaying(isPlaying && !(seg && ms >= seg.endMs));
      const length = seg ? seg.endMs - seg.startMs : player.getDuration() * 1000;
      setCurrentMs(Math.max(0, Math.min(ms - (seg?.startMs ?? 0), length)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      const state = player.getPlayerState();
      if (state === YTState.Playing || state === YTState.Buffering) player.pauseVideo();
    };
  }, [player]);

  useEffect(() => {
    player?.setPlaybackRate(playbackRate);
  }, [player, playbackRate]);

  const seekToStart = useCallback(() => {
    player?.seekTo((segmentRef.current?.startMs ?? 0) / 1000, true);
  }, [player]);

  const play = useCallback(() => {
    if (!player) return;
    const seg = segmentRef.current;
    const ms = player.getCurrentTime() * 1000;
    if (player.getPlayerState() === YTState.Ended || (seg && (ms < seg.startMs - 50 || ms >= seg.endMs - 20))) seekToStart();
    player.playVideo();
  }, [player, seekToStart]);

  const pause = useCallback(() => player?.pauseVideo(), [player]);

  const toggle = useCallback(() => {
    if (!player) return;
    const state = player.getPlayerState();
    if (state === YTState.Playing || state === YTState.Buffering) player.pauseVideo();
    else play();
  }, [player, play]);

  const restart = useCallback(() => {
    if (!player) return;
    seekToStart();
    player.playVideo();
  }, [player, seekToStart]);

  /** Tua tới `ms` (tính từ đầu đoạn nếu có `segment`). */
  const seek = useCallback(
    (ms: number) => {
      if (!player) return;
      const seg = segmentRef.current;
      const length = seg ? seg.endMs - seg.startMs : player.getDuration() * 1000;
      const target = Math.max(0, Math.min(ms, Math.max(0, length - 1)));
      player.seekTo(((seg?.startMs ?? 0) + target) / 1000, true);
      setCurrentMs(target);
    },
    [player],
  );

  const playSegment = useCallback(
    (next: AudioSegment) => {
      segmentRef.current = next;
      setCurrentMs(0);
      restart();
    },
    [restart],
  );

  const durationMs = segment ? segment.endMs - segment.startMs : 0;
  return { ready: Boolean(player), playing, currentMs, durationMs, play, pause, toggle, restart, seek, playSegment };
}

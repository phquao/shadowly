"use client";

import { useAudioPlayer, type AudioSegment } from "@/hooks/use-audio-player";
import { useYouTubePlayer } from "@/hooks/use-youtube-player";
import type { YTPlayer } from "@/lib/youtube/player";

/**
 * Trình phát tiếng mẫu: file audio (giọng AI, file tải lên) hoặc trình phát YouTube.
 * Gọi cả hai hook (hook không gọi có điều kiện được), hook không dùng tới nhận null nên không làm gì.
 */
export function useSamplePlayer(
  url: string | null,
  youtube: YTPlayer | null,
  playbackRate = 1,
  segment: AudioSegment | null = null,
) {
  const audio = useAudioPlayer(youtube ? null : url, playbackRate, segment);
  const video = useYouTubePlayer(youtube, playbackRate, segment);
  return youtube ? video : audio;
}

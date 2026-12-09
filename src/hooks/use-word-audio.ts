"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadTts } from "@/hooks/use-tts";
import { requestIpa } from "@/lib/api/client";
import { SLOW_WORD_RATE } from "@/lib/config/practice";

/** Hai nút nghe một từ: tốc độ thường (loa) và chậm (rùa). */
export const WORD_SPEEDS = [
  { rate: 1, icon: "speaker", label: "Nghe cách đọc" },
  {
    rate: SLOW_WORD_RATE,
    icon: "turtle",
    label: `Nghe chậm ×${SLOW_WORD_RATE}`,
  },
] as const;

/**
 * Phát riêng một từ bằng giọng của bài. Mỗi từ chỉ gọi Azure một lần mỗi phiên;
 * bản chậm dùng lại đúng audio đó, chỉ giảm tốc độ phát.
 */
export function useWordAudio(voiceId: string, onBeforePlay?: () => void) {
  const playerRef = useRef<HTMLAudioElement | null>(null);
  /** Lượt bấm mới nhất: audio tải xong muộn của lượt cũ thì bỏ, không phát chồng lên nhau. */
  const requestRef = useRef(0);
  /** Từ vừa bấm nghe mà không phát được */
  const [failedWord, setFailedWord] = useState<string | null>(null);

  useEffect(() => () => playerRef.current?.pause(), []);

  const play = useCallback(
    async (word: string, rate = 1, voice = voiceId) => {
      onBeforePlay?.();
      playerRef.current?.pause();
      setFailedWord(null);
      const request = ++requestRef.current;
      try {
        const audio = await loadTts(word, voice);
        if (request !== requestRef.current) return;
        playerRef.current?.pause();
        const player = new Audio(audio.url);
        player.playbackRate = rate;
        playerRef.current = player;
        await player.play();
      } catch {
        if (request === requestRef.current) setFailedWord(word);
      }
    },
    [voiceId, onBeforePlay],
  );

  return { play, failedWord };
}

/** Cache trong bộ nhớ: mỗi từ chỉ tra phiên âm một lần mỗi phiên. */
const ipaCache = new Map<string, Promise<string | null>>();

function loadIpa(word: string): Promise<string | null> {
  const key = word.toLowerCase();
  let pending = ipaCache.get(key);
  if (!pending) {
    pending = requestIpa(key);
    pending.catch(() => ipaCache.delete(key));
    ipaCache.set(key, pending);
  }
  return pending;
}

/** Phiên âm của một từ: undefined khi đang tra, null khi không có. */
export function useIpa(word: string | null): string | null | undefined {
  const [state, setState] = useState<{
    word: string;
    ipa: string | null;
  } | null>(null);

  useEffect(() => {
    if (!word) return;
    let cancelled = false;
    loadIpa(word).then(
      (ipa) => !cancelled && setState({ word, ipa }),
      () => !cancelled && setState({ word, ipa: null }),
    );
    return () => {
      cancelled = true;
    };
  }, [word]);

  return word && state?.word === word ? state.ipa : undefined;
}

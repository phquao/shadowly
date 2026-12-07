"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import { formatTimestamp } from "@/lib/format";
import { createYouTubePlayer, type YTPlayer } from "@/lib/youtube/player";

interface YouTubeFrameProps {
  videoId: string;
  title: string;
  onPlayer: (player: YTPlayer | null) => void;
  /** Đoạn đang phát, hiện ở góc dưới video */
  segment?: { startMs: number; endMs: number } | null;
  className?: string;
}

/**
 * Trình phát YouTube nhúng (youtube-nocookie). App không tải video về:
 * tiếng mẫu phát thẳng từ YouTube, điều khiển bằng các nút của app (useYouTubePlayer).
 */
export function YouTubeFrame({ videoId, title, onPlayer, segment, className }: YouTubeFrameProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onPlayerRef = useRef(onPlayer);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onPlayerRef.current = onPlayer;
  }, [onPlayer]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // YouTube thay thế phần tử được giao bằng iframe, nên tạo một div con riêng để React không mất dấu.
    const target = document.createElement("div");
    host.append(target);
    let player: YTPlayer | null = null;
    let disposed = false;

    createYouTubePlayer(target, videoId, (message) => !disposed && setError(message)).then(
      (created) => {
        if (disposed) {
          created.destroy();
          return;
        }
        player = created;
        setReady(true);
        onPlayerRef.current(created);
      },
      (e: Error) => !disposed && setError(e.message),
    );

    return () => {
      disposed = true;
      onPlayerRef.current(null);
      try {
        player?.destroy();
      } catch {
        // iframe đã bị gỡ khỏi trang trước khi huỷ trình phát: không cần làm gì thêm
      }
      host.replaceChildren();
    };
  }, [videoId]);

  return (
    <div
      className={clsx("relative aspect-video w-full overflow-hidden rounded-[18px] bg-ink [&_iframe]:size-full", className)}
      aria-label={`Video YouTube: ${title}`}
    >
      <div ref={hostRef} className="absolute inset-0" />
      {!ready && !error && (
        <div className="absolute inset-0 flex items-center justify-center text-white">
          <Spinner label="Đang mở trình phát YouTube" />
        </div>
      )}
      {error && (
        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink px-6 text-center text-sm font-semibold text-white">
          <Icon name="close" size={20} />
          {error}
        </div>
      )}
      {ready && !error && segment && (
        <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-bold text-white">
          {formatTimestamp(segment.startMs)} – {formatTimestamp(segment.endMs)}
        </span>
      )}
    </div>
  );
}

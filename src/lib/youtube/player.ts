/**
 * Nạp YouTube IFrame Player API (https://developers.google.com/youtube/iframe_api_reference).
 * Chỉ khai báo phần API app dùng.
 */

/** Trạng thái trình phát (getPlayerState) */
export const YTState = { Unstarted: -1, Ended: 0, Playing: 1, Paused: 2, Buffering: 3, Cued: 5 } as const;

export interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  destroy(): void;
}

interface YTPlayerOptions {
  videoId: string;
  host?: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: { target: YTPlayer }) => void;
    onError?: (event: { data: number }) => void;
  };
}

interface YTNamespace {
  Player: new (element: HTMLElement, options: YTPlayerOptions) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let loading: Promise<YTNamespace> | null = null;

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  loading ??= new Promise<YTNamespace>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Không tải được trình phát YouTube. Kiểm tra mạng rồi thử lại nhé."));
    };
    document.head.append(script);
  });
  return loading;
}

/** Mã lỗi của trình phát → thông báo cho người học. */
export function playerErrorMessage(code: number): string {
  if (code === 101 || code === 150 || code === 153) {
    return "Chủ video đã tắt phát nhúng nên app không phát được video này. Thử video khác nhé.";
  }
  if (code === 100) return "Video này không còn trên YouTube (đã bị xoá hoặc chuyển sang riêng tư).";
  return "Trình phát YouTube gặp lỗi. Tải lại trang rồi thử lại nhé.";
}

export function createYouTubePlayer(
  element: HTMLElement,
  videoId: string,
  onError: (message: string) => void,
): Promise<YTPlayer> {
  return loadYouTubeApi().then(
    (YT) =>
      new Promise<YTPlayer>((resolve) => {
        new YT.Player(element, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          playerVars: {
            playsinline: 1,
            controls: 0,
            disablekb: 1,
            rel: 0,
            iv_load_policy: 3,
            cc_load_policy: 0,
            fs: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => resolve(event.target),
            onError: (event) => onError(playerErrorMessage(event.data)),
          },
        });
      }),
  );
}

const ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Lấy videoId từ link YouTube: youtube.com/watch?v=…, youtu.be/…, /shorts/…, /embed/…, /live/…
 * Trả về null nếu không phải link một video.
 */
export function parseYouTubeId(input: string): string | null {
  const raw = input.trim();
  if (ID.test(raw)) return raw;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else {
      const match = url.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
      id = match?.[2] ?? null;
    }
  }
  return id && ID.test(id) ? id : null;
}

/** Link có dạng YouTube (để báo lỗi "không phải video" thay vì "không phải link YouTube"). */
export function looksLikeYouTube(input: string): boolean {
  return /(^|\/\/|\.)(youtube\.com|youtu\.be)\b/i.test(input.trim());
}

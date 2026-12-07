import { AppError } from "@/lib/server/errors";
import type { CaptionCue, YouTubeLookup } from "@/lib/youtube/types";

/**
 * Lấy thông tin video và phụ đề tiếng Anh của YouTube.
 * YouTube không có API chính thức cho phụ đề (Data API chỉ tải được phụ đề của chính mình),
 * nên dùng API nội bộ mà app YouTube Android gọi. Cách này có thể hỏng khi YouTube đổi:
 * khi đó báo lỗi 502 để người học tải file .srt thay thế.
 */

const PLAYER_URL = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false";
const CLIENT = { clientName: "ANDROID", clientVersion: "20.10.38", androidSdkVersion: 30, hl: "en", gl: "US" };
const USER_AGENT = `com.google.android.youtube/${CLIENT.clientVersion} (Linux; U; Android 11) gzip`;
const TIMEOUT_MS = 12_000;

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string;
}

interface PlayerResponse {
  playabilityStatus?: { status?: string; reason?: string; playableInEmbed?: boolean };
  videoDetails?: { videoId?: string; title?: string; author?: string; lengthSeconds?: string };
  captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: CaptionTrack[] } };
}

const UNAVAILABLE = "Video này không xem được (riêng tư, đã bị xoá hoặc giới hạn độ tuổi).";
const FETCH_FAILED = "Chưa lấy được phụ đề từ YouTube. Thử lại, hoặc tải file .srt nếu bạn có.";

async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    const response = await fetch(url, {
      ...init,
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9", ...init?.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  } catch (error) {
    console.warn("[youtube]", url.split("?")[0], error instanceof Error ? error.message : error);
    throw new AppError(FETCH_FAILED, 502);
  }
}

async function fetchPlayer(videoId: string): Promise<PlayerResponse> {
  const response = await request(PLAYER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ context: { client: CLIENT }, videoId, contentCheckOk: true, racyCheckOk: true }),
  });
  return (await response.json()) as PlayerResponse;
}

/** Ưu tiên phụ đề người làm (en, rồi en-*), không có thì phụ đề tự động. */
function pickTrack(tracks: CaptionTrack[]): CaptionTrack | null {
  const english = tracks.filter((t) => t.languageCode === "en" || t.languageCode.startsWith("en-"));
  const rank = (t: CaptionTrack) => (t.kind === "asr" ? 2 : 0) + (t.languageCode === "en" ? 0 : 1);
  return english.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

const clean = (text: string) => decodeEntities(text.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

/** Đọc định dạng srv3 (timedtext format 3): <p t d>…</p>, phụ đề tự động có <s t>từ</s>. */
export function parseSrv3(xml: string): CaptionCue[] {
  const cues: CaptionCue[] = [];
  for (const match of xml.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)) {
    const attrs = match[1];
    const body = match[2];
    const t = Number(attrs.match(/\bt="(\d+)"/)?.[1]);
    const d = Number(attrs.match(/\bd="(\d+)"/)?.[1] ?? 0);
    if (!Number.isFinite(t)) continue;

    const segments = [...body.matchAll(/<s\b([^>]*)>([\s\S]*?)<\/s>/g)];
    if (segments.length > 0) {
      const words = segments
        .map((s) => ({ text: clean(s[2]), startMs: t + Number(s[1].match(/\bt="(\d+)"/)?.[1] ?? 0) }))
        .filter((w) => w.text);
      if (words.length === 0) continue;
      cues.push({ startMs: t, endMs: t + d, text: words.map((w) => w.text).join(" "), words });
    } else {
      const text = clean(body);
      if (text) cues.push({ startMs: t, endMs: t + d, text });
    }
  }
  return cues;
}

export async function lookupYouTube(videoId: string): Promise<YouTubeLookup> {
  const player = await fetchPlayer(videoId);
  const status = player.playabilityStatus?.status;
  const details = player.videoDetails;

  if (!details?.videoId) {
    // YouTube hỏi "xác nhận bạn không phải bot": lỗi tạm thời, khác với video không tồn tại
    if (/bot|sign in to confirm/i.test(player.playabilityStatus?.reason ?? "")) throw new AppError(FETCH_FAILED, 502);
    throw new AppError(UNAVAILABLE, 404);
  }
  if (status === "LOGIN_REQUIRED" && !/bot/i.test(player.playabilityStatus?.reason ?? "")) {
    throw new AppError(UNAVAILABLE, 404);
  }

  const video = {
    videoId: details.videoId,
    title: details.title ?? "Video YouTube",
    author: details.author ?? "",
    durationMs: Number(details.lengthSeconds ?? 0) * 1000,
  };
  const embeddable = player.playabilityStatus?.playableInEmbed !== false;

  const track = pickTrack(player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []);
  if (!track) return { video, embeddable, captions: null };

  const url = new URL(track.baseUrl);
  url.searchParams.set("fmt", "srv3");
  const xml = await (await request(url.toString())).text();
  const cues = parseSrv3(xml);
  if (cues.length === 0) throw new AppError(FETCH_FAILED, 502);

  return { video, embeddable, captions: { kind: track.kind === "asr" ? "asr" : "manual", cues } };
}

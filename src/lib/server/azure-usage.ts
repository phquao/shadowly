import { d1 } from "@/lib/server/cloudflare/d1";
import { AppError } from "@/lib/server/errors";

/**
 * Đếm mức dùng Azure Speech theo tháng và chặn trước khi vượt hạn mức,
 * để không phát sinh phí (gói F0 miễn phí: 5 giờ chấm + 0,5 triệu ký tự giọng đọc mỗi tháng).
 *
 * Hạn mức mặc định thấp hơn mức miễn phí một chút cho an toàn, đổi được trong .env.local:
 *   AZURE_MONTHLY_STT_MINUTES (mặc định 270 phút = 4,5 giờ)
 *   AZURE_MONTHLY_TTS_CHARS   (mặc định 450.000 ký tự)
 *
 * Số liệu lưu ở bảng azure_usage trong Cloudflare D1 (chạy được trên Vercel, nhiều máy chủ dùng chung).
 * Azure tính tiền theo giây audio gửi lên, kể cả khi chấm lỗi, nên app ghi nhận TRƯỚC khi gọi Azure.
 * Mỗi lần ghi nhận là một câu UPDATE có điều kiện, nên hai yêu cầu cùng lúc không vượt hạn mức được.
 */

export interface MonthUsage {
  /** Số giây audio đã gửi đi chấm phát âm */
  sttSeconds: number;
  sttRequests: number;
  /** Số ký tự đã gửi đi đọc mẫu */
  ttsChars: number;
  ttsRequests: number;
  /** Số lần app đã chặn vì chạm hạn mức */
  blocked: number;
}

export const STT_LIMIT_SECONDS = (Number(process.env.AZURE_MONTHLY_STT_MINUTES) || 270) * 60;
export const TTS_LIMIT_CHARS = Number(process.env.AZURE_MONTHLY_TTS_CHARS) || 450_000;

const empty = (): MonthUsage => ({ sttSeconds: 0, sttRequests: 0, ttsChars: 0, ttsRequests: 0, blocked: 0 });

/** Tháng theo giờ UTC, khớp kỳ tính hạn mức của Azure. */
export function monthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

type Column = "stt_seconds" | "tts_chars";
type Counter = "stt_requests" | "tts_requests";

/** Cộng `amount` vào `column` nếu không vượt `limit`; vượt thì đếm một lần bị chặn và trả về false. */
async function reserve(column: Column, counter: Counter, amount: number, limit: number): Promise<boolean> {
  const month = monthKey();
  await d1("INSERT OR IGNORE INTO azure_usage (month) VALUES (?)", [month]);
  const { changes } = await d1(
    `UPDATE azure_usage SET ${column} = ${column} + ?, ${counter} = ${counter} + 1 WHERE month = ? AND ${column} + ? <= ?`,
    [amount, month, amount, limit],
  );
  if (changes > 0) return true;
  await d1("UPDATE azure_usage SET blocked = blocked + 1 WHERE month = ?", [month]);
  return false;
}

function resetDay(): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return next.toLocaleDateString("vi-VN", { day: "numeric", month: "numeric", timeZone: "Asia/Ho_Chi_Minh" });
}

/** Độ dài (giây) của WAV PCM 16-bit; đọc từ header, sai định dạng thì ước lượng theo 16 kHz mono. */
export function wavSeconds(wav: Buffer): number {
  if (wav.length >= 44 && wav.toString("ascii", 0, 4) === "RIFF") {
    const byteRate = wav.readUInt32LE(28);
    if (byteRate > 0) return Math.max(0, wav.length - 44) / byteRate;
  }
  return wav.length / 32_000;
}

/** Ghi nhận một lần chấm phát âm; vượt hạn mức tháng thì chặn (429), không gọi Azure. */
export async function reserveAssessment(seconds: number): Promise<void> {
  // Azure làm tròn theo giây
  if (await reserve("stt_seconds", "stt_requests", Math.ceil(seconds), STT_LIMIT_SECONDS)) return;
  throw new AppError(
    `Đã dùng hết hạn mức chấm phát âm miễn phí của Azure tháng này (${Math.round(STT_LIMIT_SECONDS / 60)} phút). ` +
      `App tạm dừng chấm để không phát sinh phí, sẽ mở lại từ ngày ${resetDay()}.`,
    429,
  );
}

/** Ghi nhận một lần đọc mẫu; vượt hạn mức tháng thì chặn (429), client tự dùng giọng của trình duyệt. */
export async function reserveSpeech(chars: number): Promise<void> {
  if (await reserve("tts_chars", "tts_requests", chars, TTS_LIMIT_CHARS)) return;
  throw new AppError(
    `Đã dùng hết hạn mức giọng đọc miễn phí của Azure tháng này. App tạm dừng giọng Azure để không phát sinh phí, sẽ mở lại từ ngày ${resetDay()}.`,
    429,
  );
}

export async function usageSummary(): Promise<{
  month: string;
  usage: MonthUsage;
  limits: { sttSeconds: number; ttsChars: number };
}> {
  const month = monthKey();
  const { rows } = await d1<{
    stt_seconds: number;
    stt_requests: number;
    tts_chars: number;
    tts_requests: number;
    blocked: number;
  }>("SELECT stt_seconds, stt_requests, tts_chars, tts_requests, blocked FROM azure_usage WHERE month = ?", [month]);
  const r = rows[0];
  const usage = r
    ? {
        sttSeconds: r.stt_seconds,
        sttRequests: r.stt_requests,
        ttsChars: r.tts_chars,
        ttsRequests: r.tts_requests,
        blocked: r.blocked,
      }
    : empty();
  return { month, usage, limits: { sttSeconds: STT_LIMIT_SECONDS, ttsChars: TTS_LIMIT_CHARS } };
}

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/lib/server/errors";

/**
 * Đếm mức dùng Azure Speech theo tháng và chặn trước khi vượt hạn mức,
 * để không phát sinh phí (gói F0 miễn phí: 5 giờ chấm + 0,5 triệu ký tự giọng đọc mỗi tháng).
 *
 * Hạn mức mặc định thấp hơn mức miễn phí một chút cho an toàn, đổi được trong .env.local:
 *   AZURE_MONTHLY_STT_MINUTES (mặc định 270 phút = 4,5 giờ)
 *   AZURE_MONTHLY_TTS_CHARS   (mặc định 450.000 ký tự)
 *
 * Số liệu lưu ở .data/azure-usage.json (máy đang chạy server). Azure tính tiền theo giây audio gửi lên,
 * kể cả khi chấm lỗi, nên app ghi nhận TRƯỚC khi gọi Azure.
 * Lưu ý: trên Vercel ổ đĩa không giữ được dữ liệu, cần chuyển sang kho lưu trữ khác trước khi deploy.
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

type UsageFile = { months: Record<string, MonthUsage> };

const FILE = path.join(process.cwd(), ".data", "azure-usage.json");

export const STT_LIMIT_SECONDS = (Number(process.env.AZURE_MONTHLY_STT_MINUTES) || 270) * 60;
export const TTS_LIMIT_CHARS = Number(process.env.AZURE_MONTHLY_TTS_CHARS) || 450_000;

const empty = (): MonthUsage => ({ sttSeconds: 0, sttRequests: 0, ttsChars: 0, ttsRequests: 0, blocked: 0 });

/** Tháng theo giờ UTC, khớp kỳ tính hạn mức của Azure. */
export function monthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

async function load(): Promise<UsageFile> {
  try {
    return JSON.parse(await readFile(FILE, "utf8")) as UsageFile;
  } catch {
    return { months: {} };
  }
}

async function save(data: UsageFile) {
  await mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2));
  await rename(tmp, FILE);
}

// Các yêu cầu chạy nối tiếp nhau khi đọc/ghi file để không ghi đè số liệu của nhau.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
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
export function reserveAssessment(seconds: number): Promise<void> {
  // Azure làm tròn theo giây
  const billed = Math.ceil(seconds);
  return serial(async () => {
    const data = await load();
    const key = monthKey();
    const month = (data.months[key] ??= empty());
    if (month.sttSeconds + billed > STT_LIMIT_SECONDS) {
      month.blocked++;
      await save(data);
      throw new AppError(
        `Đã dùng hết hạn mức chấm phát âm miễn phí của Azure tháng này (${Math.round(STT_LIMIT_SECONDS / 60)} phút). ` +
          `App tạm dừng chấm để không phát sinh phí, sẽ mở lại từ ngày ${resetDay()}.`,
        429,
      );
    }
    month.sttSeconds += billed;
    month.sttRequests++;
    await save(data);
  });
}

/** Ghi nhận một lần đọc mẫu; vượt hạn mức tháng thì chặn (429), client tự dùng giọng của trình duyệt. */
export function reserveSpeech(chars: number): Promise<void> {
  return serial(async () => {
    const data = await load();
    const key = monthKey();
    const month = (data.months[key] ??= empty());
    if (month.ttsChars + chars > TTS_LIMIT_CHARS) {
      month.blocked++;
      await save(data);
      throw new AppError(
        `Đã dùng hết hạn mức giọng đọc miễn phí của Azure tháng này. App tạm dừng giọng Azure để không phát sinh phí, sẽ mở lại từ ngày ${resetDay()}.`,
        429,
      );
    }
    month.ttsChars += chars;
    month.ttsRequests++;
    await save(data);
  });
}

export async function usageSummary(): Promise<{ month: string; usage: MonthUsage; limits: { sttSeconds: number; ttsChars: number } }> {
  const data = await load();
  const month = monthKey();
  return { month, usage: data.months[month] ?? empty(), limits: { sttSeconds: STT_LIMIT_SECONDS, ttsChars: TTS_LIMIT_CHARS } };
}

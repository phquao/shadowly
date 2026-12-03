import OpenAI from "openai";
import { AppError } from "@/lib/server/errors";

/** Model đổi được qua .env.local, không cần sửa code. */
export const OPENAI_ASSESS_MODEL = process.env.OPENAI_ASSESS_MODEL || "gpt-audio-1.5";
export const OPENAI_FEEDBACK_MODEL = process.env.OPENAI_FEEDBACK_MODEL || "gpt-5.4-mini";

export function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

let client: OpenAI | null = null;

export function getOpenAI(): OpenAI {
  if (!hasOpenAIKey()) throw new AppError("Chưa cấu hình OPENAI_API_KEY trong .env.local.", 500);
  client ??= new OpenAI();
  return client;
}

/** Gọi thẳng Gemini của Google (endpoint tương thích OpenAI) khi có GEMINI_API_KEY; dùng để "đua" với proxy. */
export const GEMINI_ASSESS_MODEL = process.env.ASSESS_GEMINI_MODEL || "gemini-3.8-flash";
const GEMINI_BASE_URL = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai/";
let gemini: OpenAI | null = null;

export function getGeminiDirect(): OpenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  gemini ??= new OpenAI({ apiKey: process.env.GEMINI_API_KEY, baseURL: GEMINI_BASE_URL });
  return gemini;
}

/** Đổi lỗi của OpenAI SDK thành thông báo tiếng Việt cho người dùng. */
export function toOpenAIAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof OpenAI.AuthenticationError) {
    return new AppError("OPENAI_API_KEY trong .env.local không hợp lệ.", 500);
  }
  if (error instanceof OpenAI.RateLimitError) {
    return new AppError("OpenAI đang giới hạn lượt gọi hoặc tài khoản hết credit. Thử lại sau nhé.", 429);
  }
  if (error instanceof OpenAI.APIError && error.status === 402) {
    return new AppError("Tài khoản OpenAI (hoặc proxy) đã hết số dư. Nạp thêm credit rồi thử lại nhé.", 402);
  }
  if (error instanceof OpenAI.APIError && error.status === 423) {
    // Proxy (vd. vilao.ai) khoá model khi đổi giá, chờ chủ tài khoản bấm "Confirm new price".
    return new AppError("Nhà cung cấp AI vừa đổi giá model và đang chờ bạn xác nhận: vào trang quản lý API key → Models → Confirm new price.", 423);
  }
  if (error instanceof OpenAI.PermissionDeniedError) {
    return new AppError(`API key chưa được cấp quyền dùng model này. Nhà cung cấp báo: "${error.message}".`, 403);
  }
  if (error instanceof OpenAI.NotFoundError) {
    return new AppError("Tài khoản OpenAI chưa dùng được model này. Kiểm tra OPENAI_*_MODEL trong .env.local.", 502);
  }
  if (error instanceof OpenAI.APIError) {
    console.error(error);
    return new AppError(`OpenAI báo lỗi (${error.status ?? "mạng"}). Thử lại sau nhé.`, 502);
  }
  console.error(error);
  return new AppError("Không gọi được OpenAI. Thử lại sau nhé.", 502);
}

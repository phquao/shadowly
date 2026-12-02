import { voicedMs } from "@/lib/audio/voice-activity";
import type { AccentConfig } from "@/lib/config/accents";
import { AppError } from "@/lib/server/errors";
import { assessPronunciation } from "@/lib/server/azure-speech";
import { hasOpenAIKey } from "@/lib/server/openai";
import { assessWithOpenAI } from "@/lib/server/openai-assessment";
import type { AssessmentResult } from "@/lib/types";

export type AssessmentProvider = "openai" | "azure";

/** ASSESSMENT_PROVIDER trong .env.local; bỏ trống thì dùng OpenAI nếu có key, không thì Azure. */
export function assessmentProvider(): AssessmentProvider {
  const configured = process.env.ASSESSMENT_PROVIDER;
  if (configured === "openai" || configured === "azure") return configured;
  return hasOpenAIKey() ? "openai" : "azure";
}

/** Dưới mức này coi như không có giọng nói (một từ ngắn đọc rõ đã khoảng 300 ms). */
const MIN_VOICED_MS = 250;

export async function assess(wav: Buffer, referenceText: string, accent: AccentConfig): Promise<AssessmentResult> {
  const voiced = voicedMs(wav);
  if (voiced !== null && voiced < MIN_VOICED_MS) {
    throw new AppError("Không nghe thấy giọng của bạn trong bản ghi. Kiểm tra mic rồi đọc to, rõ câu mẫu nhé.", 422);
  }
  return assessmentProvider() === "openai"
    ? assessWithOpenAI(wav, referenceText, accent)
    : assessPronunciation(wav, referenceText, accent);
}

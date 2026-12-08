import { trimSilence, voicedMs } from "@/lib/audio/voice-activity";
import type { AccentConfig } from "@/lib/config/accents";
import { AppError } from "@/lib/server/errors";
import { assessPassagePronunciation, assessPronunciation } from "@/lib/server/azure-speech";
import { reserveAssessment, wavSeconds } from "@/lib/server/azure-usage";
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

export type AssessMode = "sentence" | "passage";

/** @param mode "passage": bản ghi đọc cả đoạn văn, dài tới 2 phút, chấm bằng nhận dạng liên tục của Azure. */
export async function assess(
  wav: Buffer,
  referenceText: string,
  accent: AccentConfig,
  mode: AssessMode = "sentence",
): Promise<AssessmentResult> {
  const voiced = voicedMs(wav);
  if (voiced !== null && voiced < MIN_VOICED_MS) {
    throw new AppError("Không nghe thấy giọng của bạn trong bản ghi. Kiểm tra mic rồi đọc to, rõ câu mẫu nhé.", 422);
  }
  if (assessmentProvider() === "openai") return assessWithOpenAI(wav, referenceText, accent);
  // Azure tính theo giây audio và chấm lâu hơn khi bản ghi dài: bỏ khoảng lặng đầu/cuối trước khi gửi.
  const speech = trimSilence(wav);
  // Ghi nhận mức dùng và chặn khi chạm hạn mức tháng, để không phát sinh phí
  try {
    await reserveAssessment(wavSeconds(speech));
  } catch (error) {
    // Hết hạn mức miễn phí của Azure trong tháng: chấm qua OpenAI/proxy như trước (chậm hơn) nếu có key,
    // không có thì báo lỗi hạn mức cho người dùng.
    if (error instanceof AppError && error.status === 429 && hasOpenAIKey()) {
      return assessWithOpenAI(wav, referenceText, accent);
    }
    throw error;
  }
  return mode === "passage"
    ? assessPassagePronunciation(speech, referenceText, accent)
    : assessPronunciation(speech, referenceText, accent);
}

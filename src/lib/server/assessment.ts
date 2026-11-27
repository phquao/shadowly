import type { AccentConfig } from "@/lib/config/accents";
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

export function assess(wav: Buffer, referenceText: string, accent: AccentConfig): Promise<AssessmentResult> {
  return assessmentProvider() === "openai"
    ? assessWithOpenAI(wav, referenceText, accent)
    : assessPronunciation(wav, referenceText, accent);
}

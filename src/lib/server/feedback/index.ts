import { generateClaudeFeedback, hasAnthropicKey } from "@/lib/server/feedback/claude";
import { generateOpenAIFeedback } from "@/lib/server/feedback/openai";
import { generateRuleFeedback } from "@/lib/server/feedback/rules";
import type { FeedbackRequest } from "@/lib/server/feedback/schema";
import { hasOpenAIKey } from "@/lib/server/openai";
import type { SessionFeedback } from "@/lib/types";

export { FeedbackRequestSchema, type FeedbackRequest } from "@/lib/server/feedback/schema";

/**
 * FEEDBACK_PROVIDER trong .env.local (openai | claude | rules).
 * Bỏ trống: OpenAI nếu có key, rồi tới Claude, không có key nào thì tự sinh từ điểm số.
 */
export function generateFeedback(input: FeedbackRequest): Promise<SessionFeedback> {
  const configured = process.env.FEEDBACK_PROVIDER;
  const provider =
    configured === "openai" || configured === "claude" || configured === "rules"
      ? configured
      : hasOpenAIKey()
        ? "openai"
        : hasAnthropicKey()
          ? "claude"
          : "rules";

  if (provider === "rules") return Promise.resolve(generateRuleFeedback(input));

  const generate = provider === "openai" ? generateOpenAIFeedback : generateClaudeFeedback;
  // AI lỗi (hết credit, quá tải…) thì vẫn trả gợi ý tự sinh để màn tổng kết không bị trống.
  return generate(input).catch((error: unknown) => {
    console.warn(`Nhận xét bằng ${provider} lỗi, dùng gợi ý tự sinh:`, error instanceof Error ? error.message : error);
    return generateRuleFeedback(input);
  });
}

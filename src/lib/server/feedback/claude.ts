import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { FEEDBACK_SYSTEM_PROMPT, FeedbackSchema, type FeedbackRequest } from "@/lib/server/feedback/schema";
import { AppError } from "@/lib/server/errors";
import type { SessionFeedback } from "@/lib/types";

const client = new Anthropic();

export function hasAnthropicKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function generateClaudeFeedback(input: FeedbackRequest): Promise<SessionFeedback> {
  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(FeedbackSchema) },
      system: FEEDBACK_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Kết quả buổi luyện:\n${JSON.stringify(input, null, 2)}`,
        },
      ],
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) {
      throw new AppError("Claude chưa viết được nhận xét lúc này. Thử lại sau nhé.", 502);
    }
    return { ...response.parsed_output, source: "claude" };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Anthropic.AuthenticationError) {
      throw new AppError("Chưa cấu hình ANTHROPIC_API_KEY hợp lệ trong .env.local.", 500);
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new AppError("Claude đang quá tải, thử lại sau ít phút nhé.", 429);
    }
    if (error instanceof Anthropic.APIError) {
      throw new AppError(`Claude báo lỗi (${error.status}). Thử lại sau nhé.`, 502);
    }
    // Lỗi trước khi gửi request, thường gặp nhất là chưa có thông tin xác thực.
    console.error(error);
    throw new AppError("Không gọi được Claude. Kiểm tra ANTHROPIC_API_KEY trong .env.local.", 500);
  }
}

import { zodResponseFormat } from "openai/helpers/zod";
import { AppError } from "@/lib/server/errors";
import { FEEDBACK_SYSTEM_PROMPT, FeedbackSchema, type FeedbackRequest } from "@/lib/server/feedback/schema";
import { getOpenAI, OPENAI_FEEDBACK_MODEL, toOpenAIAppError } from "@/lib/server/openai";
import type { SessionFeedback } from "@/lib/types";

export async function generateOpenAIFeedback(input: FeedbackRequest): Promise<SessionFeedback> {
  try {
    const completion = await getOpenAI().chat.completions.parse({
      model: OPENAI_FEEDBACK_MODEL,
      reasoning_effort: "low",
      response_format: zodResponseFormat(FeedbackSchema, "session_feedback"),
      messages: [
        { role: "system", content: FEEDBACK_SYSTEM_PROMPT },
        { role: "user", content: `Kết quả buổi luyện:\n${JSON.stringify(input, null, 2)}` },
      ],
    });

    const message = completion.choices[0]?.message;
    if (!message?.parsed || message.refusal) {
      throw new AppError("AI chưa viết được nhận xét lúc này. Thử lại sau nhé.", 502);
    }
    return { ...message.parsed, source: "openai" };
  } catch (error) {
    throw toOpenAIAppError(error);
  }
}

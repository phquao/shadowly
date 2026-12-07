import { z } from "zod";
import { findVoice } from "@/lib/config/accents";
import { SENTENCE_MAX_CHARS } from "@/lib/config/practice";
import { synthesizeSpeech } from "@/lib/server/azure-speech";
import { reserveSpeech } from "@/lib/server/azure-usage";
import { AppError, errorResponse } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/require-user";

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(SENTENCE_MAX_CHARS),
  voiceId: z.string(),
});

export async function POST(request: Request) {
  try {
    await requireUser();
    const parsed = TtsRequestSchema.safeParse(await request.json());
    if (!parsed.success) throw new AppError("Câu cần đọc không hợp lệ hoặc quá dài.");

    const { text, voiceId } = parsed.data;
    if (!findVoice(voiceId)) throw new AppError("Giọng đọc không hợp lệ.");

    // Ghi nhận mức dùng và chặn khi chạm hạn mức tháng, để không phát sinh phí
    await reserveSpeech(text.length);
    return Response.json(await synthesizeSpeech(text, voiceId));
  } catch (error) {
    return errorResponse(error, "Không sinh được audio. Thử lại nhé.");
  }
}

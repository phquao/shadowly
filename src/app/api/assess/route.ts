import { getAccent, isAccentId } from "@/lib/config/accents";
import {
  MAX_UPLOAD_BYTES,
  PASSAGE_PRACTICE_MAX_CHARS,
  PASSAGE_UPLOAD_BYTES,
  SENTENCE_MAX_CHARS,
} from "@/lib/config/practice";
import { assess } from "@/lib/server/assessment";
import { AppError, errorResponse } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/require-user";

export async function POST(request: Request) {
  try {
    await requireUser();
    const form = await request.formData();
    const audio = form.get("audio");
    const referenceText = String(form.get("referenceText") ?? "").trim();
    const accent = form.get("accent");
    // "passage": luyện đọc cả bài, cho phép bản ghi và đoạn mẫu dài hơn một câu.
    const mode = form.get("mode") === "passage" ? "passage" : "sentence";
    const maxBytes = mode === "passage" ? PASSAGE_UPLOAD_BYTES : MAX_UPLOAD_BYTES;
    const maxChars = mode === "passage" ? PASSAGE_PRACTICE_MAX_CHARS : SENTENCE_MAX_CHARS;

    if (!(audio instanceof Blob) || audio.size === 0) throw new AppError("Không nhận được bản ghi âm.");
    if (audio.size > maxBytes) throw new AppError("Bản ghi âm quá dài, hãy ghi lại ngắn hơn nhé.");
    if (!referenceText || referenceText.length > maxChars) throw new AppError("Câu mẫu không hợp lệ.");
    if (!isAccentId(accent)) throw new AppError("Giọng đọc không hợp lệ.");

    const wav = Buffer.from(await audio.arrayBuffer());
    return Response.json(await assess(wav, referenceText, getAccent(accent), mode));
  } catch (error) {
    return errorResponse(error, "Không chấm được điểm. Thử ghi âm lại nhé.");
  }
}

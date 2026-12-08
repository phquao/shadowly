import { AppError, errorResponse } from "@/lib/server/errors";
import { lookupIpa } from "@/lib/server/ipa";
import { requireUser } from "@/lib/server/require-user";

/** Phiên âm Anh Mỹ của một từ (tra từ điển mở CMUdict ngay trên server, không tốn hạn mức nào). */
export async function GET(request: Request) {
  try {
    await requireUser();
    const word = new URL(request.url).searchParams.get("word")?.trim() ?? "";
    if (!word || word.length > 40) throw new AppError("Từ cần tra không hợp lệ.");
    return Response.json({ word, ipa: await lookupIpa(word) });
  } catch (error) {
    return errorResponse(error, "Không tra được phiên âm.");
  }
}

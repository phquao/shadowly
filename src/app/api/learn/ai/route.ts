import { AppError, errorResponse } from "@/lib/server/errors";
import { LearnAIRequest, learnAIProvider, runLearnAI } from "@/lib/server/learn-ai";
import { requireUser } from "@/lib/server/require-user";

/** Cho learn-app biết AI có bật không (không lộ key). */
export async function GET() {
  try {
    await requireUser();
    return Response.json({ provider: learnAIProvider() });
  } catch (error) {
    return errorResponse(error, "Không kiểm tra được cấu hình AI.");
  }
}

export async function POST(request: Request) {
  try {
    await requireUser();
    const parsed = LearnAIRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AppError("Dữ liệu gửi lên không hợp lệ.");
    return Response.json(await runLearnAI(parsed.data));
  } catch (error) {
    return errorResponse(error, "AI đang gặp lỗi. Thử lại nhé.");
  }
}

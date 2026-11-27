import { FeedbackRequestSchema, generateFeedback } from "@/lib/server/feedback";
import { AppError, errorResponse } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/require-user";

export async function POST(request: Request) {
  try {
    await requireUser();
    const parsed = FeedbackRequestSchema.safeParse(await request.json());
    if (!parsed.success) throw new AppError("Dữ liệu bài luyện không hợp lệ.");

    return Response.json(await generateFeedback(parsed.data));
  } catch (error) {
    return errorResponse(error, "Không lấy được nhận xét. Thử lại nhé.");
  }
}

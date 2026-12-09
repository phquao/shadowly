import { d1 } from "@/lib/server/cloudflare/d1";
import { MAX_SYNC_SESSIONS } from "@/lib/server/data/limits";
import { errorResponse } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/require-user";

/** Các bài luyện của tài khoản, mới cập nhật trước. */
export async function GET() {
  try {
    const user = await requireUser();
    const { rows } = await d1<{ data: string }>(
      "SELECT data FROM practice_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?",
      [user.id, MAX_SYNC_SESSIONS],
    );
    return Response.json({ sessions: rows.map((row) => JSON.parse(row.data)) });
  } catch (error) {
    return errorResponse(error, "Không tải được bài luyện từ tài khoản.");
  }
}

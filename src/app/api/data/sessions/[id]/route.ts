import { d1 } from "@/lib/server/cloudflare/d1";
import { MAX_SESSION_JSON, SAFE_ID } from "@/lib/server/data/limits";
import { AppError, errorResponse } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/require-user";

/**
 * Lưu một bài luyện. Bản nào có updatedAt mới hơn thì thắng: bản cũ gửi lên trễ
 * (vd. máy vừa có mạng lại) không ghi đè bản mới ở máy khác.
 */
export async function PUT(request: Request, ctx: RouteContext<"/api/data/sessions/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    if (!SAFE_ID.test(id)) throw new AppError("Mã bài luyện không hợp lệ.");
    const raw = await request.text();
    if (raw.length > MAX_SESSION_JSON) throw new AppError("Bài luyện quá lớn để lưu.", 413);
    const session = JSON.parse(raw) as { id?: unknown; createdAt?: unknown; updatedAt?: unknown };
    if (session.id !== id || typeof session.updatedAt !== "string" || typeof session.createdAt !== "string") {
      throw new AppError("Dữ liệu bài luyện không hợp lệ.");
    }
    await d1(
      `INSERT INTO practice_sessions (user_id, id, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
       WHERE excluded.updated_at >= practice_sessions.updated_at`,
      [user.id, id, raw, session.createdAt, session.updatedAt],
    );
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: "Dữ liệu không phải JSON." }, { status: 400 });
    return errorResponse(error, "Không lưu được bài luyện lên tài khoản.");
  }
}

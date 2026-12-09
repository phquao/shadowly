import { d1 } from "@/lib/server/cloudflare/d1";
import { DOC_KEYS, MAX_DOC_JSON, type DocKey } from "@/lib/server/data/limits";
import { AppError, errorResponse } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/require-user";

function docKey(key: string): DocKey {
  if (!(DOC_KEYS as readonly string[]).includes(key)) throw new AppError("Không có loại dữ liệu này.", 404);
  return key as DocKey;
}

/** { data, updatedAt } hoặc { data: null } khi tài khoản chưa có. */
export async function GET(_request: Request, ctx: RouteContext<"/api/data/docs/[key]">) {
  try {
    const user = await requireUser();
    const key = docKey((await ctx.params).key);
    const { rows } = await d1<{ data: string; updated_at: string }>(
      "SELECT data, updated_at FROM user_docs WHERE user_id = ? AND key = ?",
      [user.id, key],
    );
    const row = rows[0];
    return Response.json(row ? { data: JSON.parse(row.data), updatedAt: row.updated_at } : { data: null, updatedAt: null });
  } catch (error) {
    return errorResponse(error, "Không tải được dữ liệu từ tài khoản.");
  }
}

/** Ghi { data, updatedAt }; bản mới hơn thắng. Trả về bản đang lưu trên máy chủ sau khi ghi. */
export async function PUT(request: Request, ctx: RouteContext<"/api/data/docs/[key]">) {
  try {
    const user = await requireUser();
    const key = docKey((await ctx.params).key);
    const raw = await request.text();
    if (raw.length > MAX_DOC_JSON) throw new AppError("Dữ liệu quá lớn để lưu.", 413);
    const body = JSON.parse(raw) as { data?: unknown; updatedAt?: unknown };
    if (body.data === undefined || typeof body.updatedAt !== "string" || Number.isNaN(Date.parse(body.updatedAt))) {
      throw new AppError("Dữ liệu không hợp lệ.");
    }
    const { rows } = await d1<{ updated_at: string }>(
      `INSERT INTO user_docs (user_id, key, data, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
       WHERE excluded.updated_at >= user_docs.updated_at
       RETURNING updated_at`,
      [user.id, key, JSON.stringify(body.data), body.updatedAt],
    );
    // Không có dòng trả về: máy chủ đang giữ bản mới hơn.
    return Response.json({ saved: rows.length > 0 });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: "Dữ liệu không phải JSON." }, { status: 400 });
    return errorResponse(error, "Không lưu được dữ liệu lên tài khoản.");
  }
}

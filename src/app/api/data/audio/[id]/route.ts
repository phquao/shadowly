import { audioKey, objectExists, presign } from "@/lib/server/cloudflare/r2";
import { MAX_AUDIO_BYTES, SAFE_ID } from "@/lib/server/data/limits";
import { AppError, errorResponse } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/require-user";

async function keyFor(ctx: RouteContext<"/api/data/audio/[id]">) {
  const user = await requireUser();
  const { id } = await ctx.params;
  if (!SAFE_ID.test(id)) throw new AppError("Mã file không hợp lệ.");
  // File của ai nằm trong thư mục của người đó: không lấy được file của tài khoản khác.
  return audioKey(user.id, id);
}

/** Link tải file audio đã lưu (sống 10 phút); 404 khi tài khoản chưa có file này. */
export async function GET(_request: Request, ctx: RouteContext<"/api/data/audio/[id]">) {
  try {
    const key = await keyFor(ctx);
    if (!(await objectExists(key))) throw new AppError("Tài khoản chưa có file audio này.", 404);
    return Response.json({ url: await presign("GET", key) });
  } catch (error) {
    return errorResponse(error, "Không lấy được file audio.");
  }
}

/** Link để trình duyệt tải file lên thẳng R2. Body: { size, type } */
export async function POST(request: Request, ctx: RouteContext<"/api/data/audio/[id]">) {
  try {
    const key = await keyFor(ctx);
    const body = (await request.json().catch(() => null)) as { size?: unknown; type?: unknown } | null;
    const size = Number(body?.size);
    const type = typeof body?.type === "string" ? body.type : "";
    if (!Number.isFinite(size) || size <= 0 || size > MAX_AUDIO_BYTES) throw new AppError("File audio quá lớn.", 413);
    if (!/^(audio|video)\/[\w.+-]+$/.test(type)) throw new AppError("File không phải audio.");
    if (await objectExists(key)) return Response.json({ exists: true });
    return Response.json({ uploadUrl: await presign("PUT", key, 600, type) });
  } catch (error) {
    return errorResponse(error, "Không chuẩn bị được chỗ lưu file audio.");
  }
}

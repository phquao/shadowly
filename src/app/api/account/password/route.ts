import { unstable_update } from "@/auth";
import { d1 } from "@/lib/server/cloudflare/d1";
import { AppError, errorResponse } from "@/lib/server/errors";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "@/lib/server/password";
import { requireUser } from "@/lib/server/require-user";

/** Đổi mật khẩu: cần mật khẩu hiện tại. Các máy khác bị đăng xuất, máy này vẫn giữ đăng nhập. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = (await request.json().catch(() => null)) as { current?: unknown; next?: unknown } | null;
    const current = typeof body?.current === "string" ? body.current : "";
    const next = typeof body?.next === "string" ? body.next : "";
    if (next.length < MIN_PASSWORD_LENGTH || next.length > 256) {
      throw new AppError(`Mật khẩu mới cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
    }
    const { rows } = await d1<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
    if (!rows[0] || !(await verifyPassword(current, rows[0].password_hash))) {
      throw new AppError("Mật khẩu hiện tại chưa đúng.", 403);
    }
    if (current === next) throw new AppError("Mật khẩu mới phải khác mật khẩu hiện tại.");
    await d1(
      "UPDATE users SET password_hash = ?, password_version = password_version + 1, updated_at = ? WHERE id = ?",
      [await hashPassword(next), new Date().toISOString(), user.id],
    );
    // Cập nhật cookie của máy này sang phiên bản mật khẩu mới.
    await unstable_update({});
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Không đổi được mật khẩu.");
  }
}

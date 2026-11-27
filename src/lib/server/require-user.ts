import { auth } from "@/auth";
import { AppError } from "@/lib/server/errors";

/** Proxy đã chặn trước, nhưng API vẫn tự kiểm tra lại session cho chắc. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user) throw new AppError("Bạn cần đăng nhập để dùng tính năng này.", 401);
  return session.user;
}

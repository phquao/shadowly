import { NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * Bắt buộc đăng nhập cho toàn bộ app. Chưa đăng nhập thì trang chuyển về /login,
 * còn API trả 401 để người lạ không dùng tốn key Azure/OpenAI.
 */
export default auth((request) => {
  if (request.auth) return;

  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Bạn cần đăng nhập để dùng tính năng này." }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.nextUrl);
  // Giữ cả query (vd. deep link ?passage=...) để quay lại đúng trang sau khi đăng nhập.
  if (pathname !== "/" || search) loginUrl.searchParams.set("callbackUrl", pathname + search);
  return NextResponse.redirect(loginUrl);
});

export const config = {
  // Bỏ qua trang login, các route của Auth.js, file tĩnh và file có đuôi (svg, ico, wasm…)
  matcher: ["/((?!login|api/auth|_next/static|_next/image|.*\\..*).*)"],
};

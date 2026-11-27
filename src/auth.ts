import { createHash, timingSafeEqual } from "node:crypto";
import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";

/** Tạm thời: một tài khoản cố định khai trong env. Sau này thay bằng tra database. */
const LOGIN_USERNAME = process.env.AUTH_USERNAME;
const LOGIN_PASSWORD = process.env.AUTH_PASSWORD;

export const isGoogleLoginEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
export const isPasswordLoginEnabled = Boolean(LOGIN_USERNAME && LOGIN_PASSWORD);

/** So sánh không lộ thời gian; băm trước để hai chuỗi luôn cùng độ dài. */
function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

const providers: Provider[] = [];
if (isGoogleLoginEnabled) providers.push(Google);
if (isPasswordLoginEnabled) {
  providers.push(
    Credentials({
      credentials: { username: {}, password: {} },
      authorize(credentials) {
        const username = String(credentials.username ?? "").trim();
        const password = String(credentials.password ?? "");
        // Kiểm tra cả hai rồi mới kết luận, để sai username hay sai password tốn thời gian như nhau
        const usernameOk = safeEqual(username, LOGIN_USERNAME!);
        const passwordOk = safeEqual(password, LOGIN_PASSWORD!);
        if (!usernameOk || !passwordOk) return null;
        return { id: `local:${username}`, name: username };
      },
    }),
  );
}

/**
 * Đăng nhập qua Auth.js: Google và/hoặc username + password. Session lưu trong
 * cookie JWT đã mã hoá, không cần database. Env: AUTH_SECRET, cùng
 * AUTH_GOOGLE_ID/AUTH_GOOGLE_SECRET và/hoặc AUTH_USERNAME/AUTH_PASSWORD.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  pages: { signIn: "/login" },
});

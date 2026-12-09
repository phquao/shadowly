import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { d1 } from "@/lib/server/cloudflare/d1";
import { dummyHash, verifyPassword } from "@/lib/server/password";

/** Sai mật khẩu bao nhiêu lần thì tạm khoá, và khoá bao lâu */
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
/** Bao lâu kiểm tra lại một lần xem mật khẩu đã bị đổi ở máy khác chưa */
const RECHECK_MS = 5 * 60 * 1000;

class LockedError extends CredentialsSignin {
  code = "locked";
}

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  password_version: number;
}

async function recordFailure(username: string, now: Date) {
  const { rows } = await d1<{ failed_count: number }>(
    `INSERT INTO login_attempts (username, failed_count, updated_at) VALUES (?, 1, ?)
     ON CONFLICT(username) DO UPDATE SET failed_count = failed_count + 1, updated_at = excluded.updated_at
     RETURNING failed_count`,
    [username, now.toISOString()],
  );
  if ((rows[0]?.failed_count ?? 0) >= MAX_FAILED) {
    await d1("UPDATE login_attempts SET failed_count = 0, locked_until = ? WHERE username = ?", [
      new Date(now.getTime() + LOCK_MS).toISOString(),
      username,
    ]);
  }
}

/** Phiên bản mật khẩu và tên hiện tại của user; null khi user đã bị xoá. */
async function currentUser(userId: string): Promise<{ password_version: number; username: string } | null> {
  const { rows } = await d1<{ password_version: number; username: string }>(
    "SELECT password_version, username FROM users WHERE id = ?",
    [userId],
  );
  return rows[0] ?? null;
}

/**
 * Đăng nhập bằng username + mật khẩu lưu trong Cloudflare D1 (tạo bằng `npm run user:create`).
 * Session là cookie JWT đã mã hoá; cứ vài phút đối chiếu lại password_version để
 * đổi mật khẩu thì các máy khác bị đăng xuất. Env: AUTH_SECRET + biến CLOUDFLARE_*.
 */
export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { username: {}, password: {} },
      async authorize(credentials) {
        const username = String(credentials.username ?? "")
          .trim()
          .slice(0, 64);
        const password = String(credentials.password ?? "").slice(0, 256);
        if (!username || !password) return null;
        const now = new Date();

        const attempt = await d1<{ locked_until: string | null }>(
          "SELECT locked_until FROM login_attempts WHERE username = ?",
          [username],
        );
        const lockedUntil = attempt.rows[0]?.locked_until;
        if (lockedUntil && new Date(lockedUntil) > now) throw new LockedError();

        const { rows } = await d1<UserRow>(
          "SELECT id, username, password_hash, password_version FROM users WHERE username = ?",
          [username],
        );
        const user = rows[0];
        // Không có user vẫn băm một lần, để sai tên hay sai mật khẩu đều tốn thời gian như nhau.
        const ok = await verifyPassword(password, user?.password_hash ?? (await dummyHash()));
        if (!user || !ok) {
          await recordFailure(username, now);
          return null;
        }
        await d1("DELETE FROM login_attempts WHERE username = ?", [username]);
        return { id: user.id, name: user.username, passwordVersion: user.password_version };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      const now = Date.now();
      if (user) {
        token.uid = user.id;
        token.pwv = (user as { passwordVersion?: number }).passwordVersion ?? 1;
        token.checkedAt = now;
        return token;
      }
      // Cookie cũ (tài khoản trong .env trước đây) không có uid: bắt đăng nhập lại.
      if (typeof token.uid !== "string") return null;
      const due = trigger === "update" || now - Number(token.checkedAt ?? 0) > RECHECK_MS;
      if (!due) return token;
      try {
        const current = await currentUser(token.uid);
        if (current === null) return null;
        // Chính máy vừa đổi mật khẩu gọi update(): nhận phiên bản mới thay vì bị đăng xuất.
        if (trigger === "update") token.pwv = current.password_version;
        else if (current.password_version !== token.pwv) return null;
        // Tên đăng nhập có thể đã đổi bằng `npm run user:rename`
        token.name = current.username;
        token.checkedAt = now;
      } catch {
        // D1 tạm lỗi: không đăng xuất người dùng, lần sau kiểm tra lại.
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.uid === "string") session.user.id = token.uid;
      return session;
    },
  },
});

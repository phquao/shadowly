/**
 * Quản lý tài khoản (chỉ chủ app chạy trên máy mình):
 *   npm run user:create -- <username>     tạo tài khoản
 *   npm run user:password -- <username>   đặt lại mật khẩu (đăng xuất mọi máy)
 *   npm run user:rename -- <cũ> <mới>     đổi tên đăng nhập (dữ liệu giữ nguyên)
 *   npm run user:list                     xem danh sách tài khoản
 * Mật khẩu được hỏi trong terminal (không hiện chữ), không truyền qua tham số lệnh.
 */
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { d1 } from "../src/lib/server/cloudflare/d1";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/server/password";

const USERNAME = /^[a-z0-9._-]{3,32}$/i;

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const output = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    let prompted = false;
    output._writeToOutput = (s: string) => {
      if (!prompted) {
        output.output.write(s);
        prompted = true;
      }
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function askNewPassword(): Promise<string> {
  const first = await askHidden(`Mật khẩu mới (ít nhất ${MIN_PASSWORD_LENGTH} ký tự): `);
  if (first.length < MIN_PASSWORD_LENGTH) throw new Error(`Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
  const again = await askHidden("Nhập lại mật khẩu: ");
  if (first !== again) throw new Error("Hai lần nhập không khớp.");
  return first;
}

async function main() {
  const [command, username, newName] = process.argv.slice(2);
  const now = new Date().toISOString();

  if (command === "list") {
    const { rows } = await d1<{ username: string; created_at: string }>(
      "SELECT username, created_at FROM users ORDER BY created_at",
    );
    if (rows.length === 0) console.log("Chưa có tài khoản nào.");
    for (const row of rows) console.log(`${row.username}  (tạo ${row.created_at.slice(0, 10)})`);
    return;
  }

  if (!username || !USERNAME.test(username)) {
    throw new Error("Tên đăng nhập 3–32 ký tự: chữ không dấu, số, dấu chấm, gạch dưới, gạch ngang.");
  }

  if (command === "create") {
    const exists = await d1("SELECT 1 FROM users WHERE username = ?", [username]);
    if (exists.rows.length) throw new Error(`Đã có tài khoản "${username}". Dùng user:password để đổi mật khẩu.`);
    const hash = await hashPassword(await askNewPassword());
    await d1(
      "INSERT INTO users (id, username, password_hash, password_version, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
      [randomUUID(), username, hash, now, now],
    );
    console.log(`Đã tạo tài khoản "${username}".`);
    return;
  }

  if (command === "password") {
    const hash = await hashPassword(await askNewPassword());
    const { changes } = await d1(
      "UPDATE users SET password_hash = ?, password_version = password_version + 1, updated_at = ? WHERE username = ?",
      [hash, now, username],
    );
    if (!changes) throw new Error(`Không có tài khoản "${username}".`);
    await d1("DELETE FROM login_attempts WHERE username = ?", [username]);
    console.log(`Đã đổi mật khẩu "${username}". Các máy đang đăng nhập sẽ phải đăng nhập lại.`);
    return;
  }

  if (command === "rename") {
    if (!newName || !USERNAME.test(newName)) {
      throw new Error("Tên mới 3–32 ký tự: chữ không dấu, số, dấu chấm, gạch dưới, gạch ngang.");
    }
    const taken = await d1("SELECT 1 FROM users WHERE username = ?", [newName]);
    if (taken.rows.length && newName.toLowerCase() !== username.toLowerCase()) {
      throw new Error(`Đã có tài khoản "${newName}".`);
    }
    const { changes } = await d1("UPDATE users SET username = ?, updated_at = ? WHERE username = ?", [newName, now, username]);
    if (!changes) throw new Error(`Không có tài khoản "${username}".`);
    console.log(`Đã đổi "${username}" thành "${newName}". Lần sau đăng nhập bằng tên mới; dữ liệu giữ nguyên.`);
    return;
  }

  throw new Error("Lệnh: create <username> | password <username> | rename <cũ> <mới> | list");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

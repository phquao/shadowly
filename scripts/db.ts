/**
 * Áp các file SQL trong db/migrations lên Cloudflare D1 (theo thứ tự tên file, mỗi file một lần).
 * Chạy: npm run db:migrate
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { d1 } from "../src/lib/server/cloudflare/d1";

const dir = join(import.meta.dirname, "..", "db", "migrations");

async function main() {
  await d1("CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  const done = new Set((await d1<{ name: string }>("SELECT name FROM _migrations")).rows.map((r) => r.name));
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    if (done.has(file)) continue;
    // D1 HTTP API nhận nhiều câu lệnh trong một lần gửi khi không có params.
    const sql = readFileSync(join(dir, file), "utf8");
    await d1(sql);
    await d1("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)", [file, new Date().toISOString()]);
    console.log(`Đã áp ${file}`);
  }
  console.log(files.every((f) => done.has(f)) ? "Database đã mới nhất." : "Xong.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

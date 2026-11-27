// Gộp src/ thành dist/index.html một file (publish link / mở offline).
import fs from "node:fs"; import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = path.join(root, "src");
let html = fs.readFileSync(path.join(src, "index.html"), "utf8");
html = html.replace(/<link rel="stylesheet" href="([^"]+)" \/>/, (_, f) => `<style>\n${fs.readFileSync(path.join(src, f), "utf8")}\n</style>`);
html = html.replace(/<!-- build:scripts -->([\s\S]*?)<!-- \/build:scripts -->/, (_, block) => {
  const files = [...block.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  const js = files.map((f) => `/* ── ${f} ── */\n` + fs.readFileSync(path.join(src, f), "utf8").replace(/<\/script/gi, "<\\/script")).join("\n");
  return `<script>\n${js}\n</script>`;
});
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/index.html"), html);
console.log(`dist/index.html — ${(html.length / 1024).toFixed(0)} KB`);
// --out <file>: ghi thêm một bản (vd. ../public/learn/index.html khi nằm trong Shadowly)
const i = process.argv.indexOf("--out");
if (i > 0 && process.argv[i + 1]) {
  const out = path.resolve(root, process.argv[i + 1]);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log(`→ ${path.relative(process.cwd(), out)}`);
}

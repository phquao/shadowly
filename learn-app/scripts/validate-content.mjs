// Kiểm tra nội dung: ID trùng, field thiếu, đáp án order khớp token, fill khớp số chỗ trống.
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const files = ["profile.js", "week1.js", "week2.js", "questions.js"];
const ctx = { window: {} }; ctx.window = ctx; vm.createContext(ctx);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, "src/data", f), "utf8"), ctx, { filename: f });
const D = ctx.EFPD; const errs = []; const ids = new Set();
const uniq = (id, where) => { if (!id) errs.push(`${where}: thiếu id`); else if (ids.has(id)) errs.push(`ID trùng: ${id} (${where})`); else ids.add(id); };
for (const L of D.lessons) {
  uniq(L.id, "lesson");
  for (const k of ["title", "objective", "output"]) if (!L[k]?.en || !L[k]?.vi) errs.push(`${L.id}: thiếu ${k}`);
  if (L.type === "review") { if (!L.interview?.length) errs.push(`${L.id}: review thiếu interview`); continue; }
  L.vocab.forEach(v => { uniq(v.id, L.id); for (const k of ["en","ipa","stress","vi"]) if (!v[k]) errs.push(`${v.id}: thiếu ${k}`); if (!v.ex?.en || !v.ex?.vi) errs.push(`${v.id}: thiếu ví dụ`); });
  L.grammar.forEach(g => { uniq(g.id, L.id); if (!g.examples?.length || !g.mistakes?.length) errs.push(`${g.id}: thiếu ví dụ/lỗi`); });
  L.building.forEach(b => { uniq(b.id, L.id);
    if (b.kind === "order" && b.tokens.join(" ") !== b.answer) errs.push(`${b.id}: tokens không khớp đáp án`);
    if (b.kind === "fill") { const n = b.text.split("___").length - 1; if (n !== b.answers.length) errs.push(`${b.id}: số chỗ trống ${n} ≠ ${b.answers.length}`); b.answers.forEach(a => { if (b.options && !b.options.includes(a)) errs.push(`${b.id}: đáp án ${a} không có trong options`); }); }
  });
  L.translation.forEach(t => uniq(t.id, L.id));
  if (!L.speaking?.sampleBasic || !L.speaking?.followUps?.length) errs.push(`${L.id}: speaking thiếu`);
  if (L.vocab.length < 5 || L.shadowing.length < 4 || L.building.length < 4 || L.translation.length < 3) errs.push(`${L.id}: thiếu số lượng bài`);
}
const cats = new Set(D.questionCategories.map(c => c.id));
for (const q of D.questions) { uniq(q.id, "question"); if (!cats.has(q.cat)) errs.push(`${q.id}: category sai`); for (const k of ["en","vi","basic","advanced","purposeVi"]) if (!q[k]) errs.push(`${q.id}: thiếu ${k}`); }
const projIds = new Set(D.projects.map(p => p.id));
[...D.lessons.map(l => l.speaking?.projects || []), ...D.questions.map(q => q.projects)].flat().forEach(p => { if (!projIds.has(p)) errs.push(`project không tồn tại: ${p}`); });
console.log(`Lessons: ${D.lessons.length}, phrases: ${D.lessons.flatMap(l => l.vocab || []).length}, questions: ${D.questions.length}`);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); } else console.log("OK — nội dung hợp lệ");

// Xem mức dùng Azure Speech mà Shadowly đã ghi nhận: node scripts/azure-usage.mjs
import { readFileSync } from "node:fs";

const sttLimit = (Number(process.env.AZURE_MONTHLY_STT_MINUTES) || 270) * 60;
const ttsLimit = Number(process.env.AZURE_MONTHLY_TTS_CHARS) || 450_000;
let data = { months: {} };
try {
  data = JSON.parse(readFileSync(new URL("../.data/azure-usage.json", import.meta.url), "utf8"));
} catch {
  console.log("Chưa có lượt gọi Azure nào được ghi nhận (.data/azure-usage.json chưa có).");
}
for (const m of Object.keys(data.months).sort().reverse()) {
  const u = data.months[m];
  console.log(
    `${m}: chấm ${(u.sttSeconds / 60).toFixed(1)}/${sttLimit / 60} phút (${u.sttRequests} lượt, ${((u.sttSeconds / sttLimit) * 100).toFixed(1)}%)` +
      ` · đọc mẫu ${u.ttsChars.toLocaleString("vi-VN")}/${ttsLimit.toLocaleString("vi-VN")} ký tự (${u.ttsRequests} lượt)` +
      ` · bị chặn ${u.blocked} lần`,
  );
}

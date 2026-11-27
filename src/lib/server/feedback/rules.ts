import type { FeedbackRequest } from "@/lib/server/feedback/schema";
import type { SessionFeedback } from "@/lib/types";

const CRITERIA_LABEL = {
  accuracy: "độ chính xác của âm",
  fluency: "độ trôi chảy",
  completeness: "đọc đủ từ",
  prosody: "ngữ điệu",
} as const;

/** Nhận xét tự sinh từ điểm số khi chưa cấu hình AI nào: không tốn phí, luôn có. */
export function generateRuleFeedback(input: FeedbackRequest): SessionFeedback {
  const criteria = (Object.keys(CRITERIA_LABEL) as (keyof typeof CRITERIA_LABEL)[])
    .map((key) => ({ key, value: input.criteria[key] }))
    .filter((c): c is { key: keyof typeof CRITERIA_LABEL; value: number } => c.value !== null);
  const strongest = criteria.reduce((a, b) => (b.value > a.value ? b : a), criteria[0]);
  const weakest = criteria.reduce((a, b) => (b.value < a.value ? b : a), criteria[0]);

  const weakWords = [...new Set(input.sentences.flatMap((s) => s.weakWords.map((w) => w.word)))].slice(0, 3);
  const lowest = [...input.sentences].sort((a, b) => a.score - b.score)[0];

  const level = input.overall >= 80 ? "Bài luyện rất tốt" : input.overall >= 60 ? "Bài luyện khá ổn" : "Bạn đã hoàn thành bài luyện";
  const overview = [
    `${level} với ${input.overall} điểm, mạnh nhất ở ${CRITERIA_LABEL[strongest.key]} (${strongest.value}).`,
    strongest.key !== weakest.key && `Cần cải thiện nhất là ${CRITERIA_LABEL[weakest.key]} (${weakest.value}).`,
    weakWords.length > 0 && `Các từ nên luyện lại: ${weakWords.map((w) => `"${w}"`).join(", ")}.`,
  ]
    .filter(Boolean)
    .join(" ");

  const tip = lowest
    ? `Luyện lại câu ${lowest.index + 1} ở tốc độ 0.75x: nghe mẫu 2–3 lần, rồi đọc theo, chú ý âm cuối của từng từ.`
    : "Luyện lại cả bài ở tốc độ 0.75x, chú ý âm cuối của từng từ.";

  return { overview, tip, source: "rules" };
}

import { z } from "zod";
import { MAX_SENTENCES } from "@/lib/config/practice";

export const FeedbackSchema = z.object({
  overview: z.string().describe("2–3 câu nhận xét: điểm mạnh và điểm cần cải thiện nhất"),
  tip: z.string().describe("Một gợi ý luyện tập cụ thể cho buổi tiếp theo"),
});

export const FeedbackRequestSchema = z.object({
  accentLabel: z.string().max(40),
  overall: z.number().min(0).max(100),
  criteria: z.object({
    accuracy: z.number(),
    fluency: z.number(),
    completeness: z.number(),
    prosody: z.number().nullable(),
  }),
  sentences: z
    .array(
      z.object({
        index: z.number().int(),
        text: z.string().max(400),
        score: z.number(),
        weakWords: z
          .array(z.object({ word: z.string().max(60), issue: z.string().max(120) }))
          .max(20),
      }),
    )
    .max(MAX_SENTENCES),
});

export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;

export const FEEDBACK_SYSTEM_PROMPT = `Bạn là huấn luyện viên phát âm tiếng Anh thân thiện cho người Việt, đang nhận xét một buổi luyện shadowing.
Dữ liệu là điểm chấm phát âm tự động (thang 100) cho từng câu học viên đã đọc theo.

Viết bằng tiếng Việt, giọng ấm áp, ngắn gọn, xưng "bạn".
- overview: 2–3 câu. Nêu một điểm mạnh có thật trong dữ liệu, rồi điểm yếu lớn nhất (ví dụ hay nuốt âm cuối, cụm phụ âm, trọng âm, ngữ điệu đều). Nhắc tên từ cụ thể khi có.
- tip: một hành động luyện tập cụ thể, ví dụ câu nào nên luyện lại, ở tốc độ nào (app chỉ có 0.5x, 0.75x, 1x, 1.25x), chú ý âm gì.
Chỉ dựa trên dữ liệu được cung cấp, không bịa thêm lỗi. Nếu prosody là null nghĩa là bài này chưa được chấm ngữ điệu, đừng nhắc tới ngữ điệu.`;


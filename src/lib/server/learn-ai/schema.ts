import { z } from "zod";

/* ───────── Request (từ learn-app) ───────── */
const Topic = z.object({ en: z.string().max(120), vi: z.string().max(120) });
const Profile = z.string().max(800).optional();

export const EnrichRequest = z.object({
  task: z.literal("enrich"),
  topic: Topic,
  profile: Profile,
  personalize: z.boolean().default(true),
  words: z.array(z.object({ en: z.string().trim().min(1).max(80), vi: z.string().max(120).optional() })).min(1).max(50),
});
export const SuggestRequest = z.object({
  task: z.literal("suggest"),
  topic: Topic,
  profile: Profile,
  focus: z.enum(["topic", "projects", "advanced"]),
  existing: z.array(z.string().max(80)).max(120),
  count: z.number().int().min(1).max(8).default(6),
});
export const GradeRequest = z.object({
  task: z.literal("grade"),
  pattern: z.string().max(160),
  explainVi: z.string().max(800).optional(),
  promptVi: z.string().max(300),
  reference: z.array(z.string().max(300)).min(1).max(4),
  answer: z.string().trim().min(1).max(300),
});
export const GenerateRequest = z.object({
  task: z.literal("generate"),
  pattern: z.string().max(160),
  explainVi: z.string().max(800).optional(),
  profile: Profile,
  level: z.enum(["Basic", "Intermediate", "Advanced", "Mixed"]),
  count: z.number().int().min(1).max(10),
  avoid: z.array(z.string().max(300)).max(60).default([]),
  focusMistakes: z.array(z.string().max(200)).max(10).default([]),
});
export const LearnAIRequest = z.discriminatedUnion("task", [EnrichRequest, SuggestRequest, GradeRequest, GenerateRequest]);
export type LearnAIRequest = z.infer<typeof LearnAIRequest>;

/* ───────── Output (structured output của model) ───────── */
const VocabItem = {
  en: z.string().describe("Cụm từ tiếng Anh đã chuẩn hoá (giữ cách viết người học nhập nếu đúng)"),
  ipa: z.string().describe(
    "IPA giọng Mỹ (General American: có âm r, oʊ, ɑː), có dấu / ở hai đầu, dùng ˈ ˌ cho trọng âm, KHÔNG dùng dấu chấm tách âm tiết. Ví dụ: /kriˈeɪt ˈwaɪərˌfreɪmz/, /bɪld ə ˈproʊtəˌtaɪp/",
  ),
  stress: z.string().describe(
    "Trọng âm theo CHÍNH TẢ GỐC của từ (không phiên âm kiểu uh/duhns): tách âm tiết bằng -, âm tiết nhấn VIẾT HOA, chỉ ghi từ nội dung (bỏ a/an/the/to/of…), nhiều từ cách nhau ' · '. Ví dụ: 'an affordance' → af-FOR-dance; 'create wireframes' → cre-ATE · WIRE-frames; 'build a prototype' → PRO-to-type",
  ),
  vi: z.string().describe("Nghĩa tiếng Việt ngắn gọn trong ngữ cảnh công việc thiết kế"),
  exEn: z.string().describe("Câu ví dụ ngắn, dễ nói (≤ 16 từ), tình huống công việc UI/UX chung; không tên dự án/công ty, không khẳng định thành tích, không số liệu"),
  exVi: z.string().describe("Dịch tiếng Việt của câu ví dụ"),
};
export const EnrichOutput = z.object({
  items: z.array(z.object({ input: z.string().describe("Nguyên văn từ người học nhập"), ...VocabItem })),
});
export const SuggestOutput = z.object({
  items: z.array(z.object({ ...VocabItem, why: z.string().describe("Vì sao hữu ích (tiếng Việt, 1 câu)") })),
});
export const GradeOutput = z.object({
  verdict: z.enum(["correct", "partial", "wrong"]),
  criteria: z.array(
    z.object({
      key: z.enum(["structure", "meaning", "grammar", "vocab", "natural"]),
      score: z.number().describe("Điểm đạt được, không vượt quá max"),
      noteVi: z.string().describe("Nhận xét tiếng Việt cho tiêu chí này, tối đa 12 từ"),
    }),
  ),
  corrected: z.string().describe("Câu đã sửa, giữ ý và cách nói của người học càng nhiều càng tốt"),
  explanationVi: z.string().describe("Giải thích lỗi chính bằng tiếng Việt, 1 câu ngắn"),
  alsoAccepted: z.string().nullable().describe("Một cách diễn đạt đúng khác, hoặc null"),
  mistakeTag: z.string().nullable().describe("Tên lỗi ngắn tiếng Việt nếu có (vd: Thiếu mạo từ a/an), hoặc null"),
});
export const GenerateOutput = z.object({
  items: z.array(
    z.object({
      level: z.enum(["Basic", "Intermediate", "Advanced"]),
      vi: z.string().describe("Câu tiếng Việt để người học dịch"),
      answers: z.array(z.string()).describe("1–3 đáp án tiếng Anh đúng, dùng đúng cấu trúc"),
      hintWords: z.array(z.string()).describe("2–4 từ/cụm gợi ý, không phải đáp án hoàn chỉnh"),
      hintStructure: z.string().describe("Công thức gợi ý cho câu này"),
    }),
  ),
});

export const CRITERIA_MAX = { structure: 40, meaning: 20, grammar: 25, vocab: 10, natural: 5 } as const;

export const SYSTEM_PROMPT = `Bạn là trợ lý dạy tiếng Anh cho UI/UX & Product Designer người Việt (trình độ A2–B1, mục tiêu phỏng vấn và giao tiếp công việc).
Quy tắc bắt buộc:
- Câu tiếng Anh ngắn, tự nhiên, dễ nói; IPA giọng Mỹ.
- Ngữ cảnh: công việc thiết kế sản phẩm số (research, wireframe, design system, handoff, stakeholder…).
- KHÔNG bịa thành tích, số liệu, tên công ty, kết quả dự án về người học. Chỉ dùng thông tin trong profile được cung cấp. Khi cần số liệu, dùng chỗ trống dạng [number].
- Giải thích bằng tiếng Việt, ngắn gọn, thân thiện.`;

/** Quy tắc cho câu ví dụ / câu luyện do AI tạo (enrich, suggest, generate). Không dùng cho grade. */
export const EXAMPLE_RULES = `Quy tắc cho câu ví dụ (bắt buộc):
- Là câu công việc CHUNG, ngắn (≤ 16 từ), dễ nói, trong tình huống UI/UX thường ngày (review design, handoff, research, họp với PM/dev…).
- KHÔNG khẳng định người học đã làm/đạt được gì ở một dự án cụ thể (tránh kiểu "I improved X in project Y", "I led…", "I increased…", "I won…"). Ưu tiên thì hiện tại cho thói quen/quy trình ("I usually…", "We…", "Let's…", "Can you…") hoặc câu nói về mục tiêu/kế hoạch ("We want to…", "The goal is to…").
- KHÔNG dùng tên dự án, công ty, sản phẩm, cuộc thi có thật. Nếu cần nhắc dự án thì dùng chỗ trống "[project]", công ty dùng "[company]".
- KHÔNG số liệu, phần trăm, kết quả đo lường. Khi cần số thì dùng "[number]".
- Có thể dùng loại sản phẩm/lĩnh vực chung (vd: "an attendance app", "a real estate website", "a dashboard") để câu gần với công việc của người học.`;

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { zodResponseFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { AppError } from "@/lib/server/errors";
import { getOpenAI, hasOpenAIKey, OPENAI_FEEDBACK_MODEL, toOpenAIAppError } from "@/lib/server/openai";
import {
  CRITERIA_MAX,
  EnrichOutput,
  EXAMPLE_RULES,
  GenerateOutput,
  GradeOutput,
  SuggestOutput,
  SYSTEM_PROMPT,
  type LearnAIRequest,
} from "@/lib/server/learn-ai/schema";

export { LearnAIRequest } from "@/lib/server/learn-ai/schema";

type Provider = "claude" | "openai";
const CLAUDE_MODEL = process.env.LEARN_AI_CLAUDE_MODEL || "claude-sonnet-5-5";
const OPENAI_MODEL = process.env.LEARN_AI_OPENAI_MODEL || OPENAI_FEEDBACK_MODEL;
/** Số yêu cầu gửi song song mỗi vòng (1–3). 2 = nhanh hơn khi proxy chập chờn, tốn gấp đôi lượt gọi. */
const OPENAI_PARALLEL = Math.max(1, Math.min(3, Number(process.env.LEARN_AI_OPENAI_PARALLEL) || 2));

/** LEARN_AI_PROVIDER (claude | openai). Bỏ trống: Claude nếu có key, không thì OpenAI. */
export function learnAIProvider(): Provider | null {
  const forced = process.env.LEARN_AI_PROVIDER;
  if (forced === "claude" && process.env.ANTHROPIC_API_KEY) return "claude";
  if (forced === "openai" && hasOpenAIKey()) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  if (hasOpenAIKey()) return "openai";
  return null;
}

let anthropic: Anthropic | null = null;

async function callModel<S extends z.ZodType>(provider: Provider, schema: S, name: string, user: string): Promise<z.infer<S>> {
  if (provider === "claude") {
    anthropic ??= new Anthropic();
    try {
      const res = await anthropic.messages.parse({
        model: CLAUDE_MODEL,
        max_tokens: 4000,
        system: SYSTEM_PROMPT,
        output_config: { format: zodOutputFormat(schema) },
        messages: [{ role: "user", content: user }],
      });
      if (res.stop_reason === "refusal" || res.parsed_output == null) throw new AppError("AI chưa trả lời được lúc này. Thử lại nhé.", 502);
      return res.parsed_output as z.infer<S>;
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (error instanceof Anthropic.AuthenticationError) throw new AppError("ANTHROPIC_API_KEY trong .env.local không hợp lệ.", 500);
      if (error instanceof Anthropic.RateLimitError) throw new AppError("Claude đang quá tải, thử lại sau ít phút nhé.", 429);
      if (error instanceof Anthropic.APIError) throw new AppError(`Claude báo lỗi (${error.status ?? "mạng"}). Thử lại sau nhé.`, 502);
      console.error(error);
      throw new AppError("Không gọi được Claude. Thử lại sau nhé.", 502);
    }
  }
  // Proxy OpenAI-compatible (vd. api.vilao.ai) chậm (8–13 s) và hay trả HTTP 200 với body {"error":{…"overloaded"…}}
  // không có `choices`. Để nhanh hơn: mỗi vòng gửi LEARN_AI_OPENAI_PARALLEL yêu cầu cùng lúc (mặc định 2),
  // lấy kết quả hợp lệ đầu tiên rồi huỷ phần còn lại; tối đa ROUNDS vòng.
  const format = zodResponseFormat(schema, name);
  const once = async (signal: AbortSignal): Promise<z.infer<S>> => {
    let completion: unknown;
    try {
      completion = await getOpenAI().chat.completions.create({
        model: OPENAI_MODEL,
        reasoning_effort: "low",
        response_format: format,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: user },
        ],
      }, { signal });
    } catch (error) {
      throw toOpenAIAppError(error);
    }
    const c = completion as { choices?: { message?: { content?: string | null; refusal?: string | null } }[]; error?: { message?: string } };
    const msg = c.choices?.[0]?.message;
    if (!msg) throw new RetryableError(c.error?.message || "phản hồi rỗng");
    if (msg.refusal || !msg.content) throw new AppError("AI chưa trả lời được lúc này. Thử lại nhé.", 502);
    let data: unknown;
    try { data = JSON.parse(msg.content); } catch { throw new RetryableError("JSON không hợp lệ"); }
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw new RetryableError("kết quả sai định dạng");
    return parsed.data as z.infer<S>;
  };
  const ROUNDS = 3;
  let upstream = "";
  for (let round = 1; round <= ROUNDS; round++) {
    const ctl = new AbortController();
    try {
      const out = await Promise.any(Array.from({ length: OPENAI_PARALLEL }, () => once(ctl.signal)));
      return out;
    } catch (agg) {
      const errors = agg instanceof AggregateError ? agg.errors : [agg];
      const fatal = errors.find((e) => e instanceof AppError && e.status < 500);
      if (fatal) throw fatal;
      upstream = errors.map((e) => (e instanceof Error ? e.message : String(e))).at(-1) || upstream;
      console.warn(`[learn-ai] ${name}: vòng ${round}/${ROUNDS} (${OPENAI_PARALLEL} yêu cầu song song) đều lỗi — ${upstream}`);
    } finally {
      ctl.abort(); // huỷ yêu cầu còn chạy
    }
  }
  throw new AppError(`AI đang quá tải hoặc trả lời lỗi (${upstream}). Thử lại sau ít phút nhé.`, 503);
}

/** Lỗi tạm thời từ proxy (quá tải, body rỗng/sai) → được thử lại. */
class RetryableError extends Error {}

const json = (x: unknown) => JSON.stringify(x, null, 2);

/* ───────── Ngữ cảnh profile cho câu ví dụ (NEW-01) ─────────
 * learn-app gửi profile dạng "Nhãn: giá trị" mỗi dòng, gồm cả tên dự án/công ty thật
 * (Projects, Design System & AI…). Model hay lấy tên đó và bịa thành tích. Với enrich/suggest/generate
 * chỉ giữ các dòng mô tả vai trò & lĩnh vực chung; tên dự án dùng để hậu kiểm. */
const DOMAIN_LABELS = new Set(["role", "industries", "strengths", "experience"]);

function profileLines(profile?: string) {
  return (profile ?? "").split("\n").map((line) => {
    const i = line.indexOf(":");
    return i > 0 ? { label: line.slice(0, i).trim().toLowerCase(), value: line.slice(i + 1).trim() } : null;
  }).filter((x): x is { label: string; value: string } => !!x && !!x.value);
}

/** Chỉ vai trò, lĩnh vực, thế mạnh, kinh nghiệm — không tên dự án/công ty. */
function domainBrief(profile?: string) {
  return profileLines(profile).filter((l) => DOMAIN_LABELS.has(l.label)).map((l) => `${l.label}: ${l.value}`).join("\n");
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Tên riêng lấy từ dòng Projects: phần trước "–" (vd "FPT VMSmart", "House Now") + từ viết hoa/viết tắt trong đó ("FPT", "VMSmart"). */
function bannedNames(profile?: string) {
  const names = new Set<string>();
  for (const l of profileLines(profile)) {
    if (l.label !== "projects") continue;
    for (const project of l.value.split(",")) {
      const brand = project.split(/\s+[–—-]\s+/)[0].trim();
      if (brand.length < 3) continue;
      names.add(brand);
      for (const w of brand.split(/\s+/)) if (w.length >= 3 && /[A-Z]/.test(w.slice(1))) names.add(w);
    }
  }
  return [...names].sort((a, b) => b.length - a.length);
}

/** Hậu kiểm nhẹ: thay tên dự án/công ty thật bằng [project], phần trăm bằng [number]%. */
function scrub(text: string, banned: string[]) {
  let out = text;
  for (const name of banned) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(name)}(?![\\p{L}\\p{N}])`, "gu"), "[project]");
  out = out
    .replace(/(\[project\]\s*)+/g, "[project] ")
    .replace(/\[project\]\s+(project|dự án)\b/giu, "[project]")
    .replace(/\b(dự án|project)\s+\[project\]/giu, "[project]")
    .replace(/\d+(?:[.,]\d+)?\s?%/g, "[number]%")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
  return out;
}

function scrubItems<T extends Record<string, unknown>>(items: T[], keys: (keyof T)[], banned: string[]): T[] {
  return items.map((it) => {
    const next = { ...it };
    for (const k of keys) {
      const v = next[k];
      if (typeof v === "string") next[k] = scrub(v, banned) as T[keyof T];
      else if (Array.isArray(v)) next[k] = v.map((x) => (typeof x === "string" ? scrub(x, banned) : x)) as T[keyof T];
    }
    return next;
  });
}

export async function runLearnAI(input: LearnAIRequest) {
  const provider = learnAIProvider();
  if (!provider) throw new AppError("Chưa cấu hình AI (ANTHROPIC_API_KEY hoặc OPENAI_API_KEY) trong .env.local.", 503);

  switch (input.task) {
    case "enrich": {
      const domain = input.personalize ? domainBrief(input.profile) : "";
      const out = await callModel(provider, EnrichOutput, "vocab_enrich",
        `Điền thông tin cho các từ/cụm từ người học muốn thêm vào bài "${input.topic.en}" (${input.topic.vi}).
Trả về đúng ${input.words.length} mục, cùng thứ tự, "input" giữ nguyên văn. Nếu người học đã ghi nghĩa (vi) thì dùng nghĩa đó.
Với danh từ đếm được số ít đứng một mình, có thể thêm mạo từ a/an vào "en" (vd: "design handoff" → "a design handoff").
${EXAMPLE_RULES}
${domain ? `Vai trò & lĩnh vực của người học (chỉ để chọn tình huống gần gũi, không suy ra thành tích):\n${domain}` : "Câu ví dụ chung cho designer."}
Danh sách:\n${json(input.words)}`);
      const items = scrubItems(out.items.slice(0, input.words.length), ["exEn", "exVi"], bannedNames(input.profile));
      return { provider, items };
    }
    case "suggest": {
      const focus = { topic: "theo chủ đề bài học", projects: "theo lĩnh vực sản phẩm và kinh nghiệm của người học", advanced: "từ/cụm đồng nghĩa nâng cao, chuyên nghiệp hơn các cụm đã có" }[input.focus];
      const domain = domainBrief(input.profile);
      const out = await callModel(provider, SuggestOutput, "vocab_suggest",
        `Gợi ý ${input.count} cụm từ tiếng Anh hữu ích ${focus} cho bài "${input.topic.en}" (${input.topic.vi}).
Không trùng các cụm đã có: ${json(input.existing)}
${EXAMPLE_RULES}
${domain ? `Vai trò & lĩnh vực của người học (chỉ để chọn từ và tình huống gần gũi, không suy ra thành tích):\n${domain}` : ""}`);
      const items = scrubItems(out.items.slice(0, input.count), ["exEn", "exVi", "why"], bannedNames(input.profile));
      return { provider, items };
    }
    case "grade": {
      const out = await callModel(provider, GradeOutput, "grammar_grade",
        `Chấm câu dịch Việt → Anh của người học. Cấu trúc đang luyện: "${input.pattern}".
${input.explainVi ? `Giải thích cấu trúc: ${input.explainVi}` : ""}
Câu tiếng Việt: "${input.promptVi}"
Đáp án tham khảo (chấp nhận cách diễn đạt khác nếu đúng ngữ pháp, đúng ý, dùng đúng cấu trúc): ${json(input.reference)}
Câu của người học: "${input.answer}"
Chấm theo 5 tiêu chí, điểm tối đa: structure ${CRITERIA_MAX.structure} (dùng đúng cấu trúc), meaning ${CRITERIA_MAX.meaning} (đúng ý), grammar ${CRITERIA_MAX.grammar}, vocab ${CRITERIA_MAX.vocab}, natural ${CRITERIA_MAX.natural} (tự nhiên, chính tả, viết hoa).
verdict: correct nếu tổng ≥ 90, partial nếu 50–89, wrong nếu < 50. Lỗi viết hoa/chính tả nhỏ chỉ trừ ở natural.\nViết thật ngắn gọn: mỗi nhận xét tiêu chí ≤ 12 từ, phần giải thích 1 câu.`);
      const criteria = (Object.keys(CRITERIA_MAX) as (keyof typeof CRITERIA_MAX)[]).map((key) => {
        const c = out.criteria.find((x) => x.key === key);
        const max = CRITERIA_MAX[key];
        return { key, max, score: Math.max(0, Math.min(max, Math.round(c?.score ?? 0))), noteVi: c?.noteVi ?? "" };
      });
      const score = criteria.reduce((a, c) => a + c.score, 0);
      const verdict = score >= 90 ? "correct" : score >= 50 ? "partial" : "wrong";
      return { provider, ...out, verdict, criteria, score };
    }
    case "generate": {
      const domain = domainBrief(input.profile);
      const out = await callModel(provider, GenerateOutput, "grammar_generate",
        `Tạo ${input.count} câu tiếng Việt để người học dịch sang tiếng Anh, luyện cấu trúc "${input.pattern}".
${input.explainVi ? `Giải thích cấu trúc: ${input.explainVi}` : ""}
Độ khó: ${input.level === "Mixed" ? "trộn Basic → Advanced, tăng dần" : input.level}.
Ngữ cảnh công việc designer. Không lặp các câu đã làm: ${json(input.avoid)}
${input.focusMistakes.length ? `Tập trung vào các lỗi người học hay mắc: ${json(input.focusMistakes)}` : ""}
${EXAMPLE_RULES.replace("câu ví dụ", "câu luyện (cả câu tiếng Việt và đáp án)")}
${domain ? `Vai trò & lĩnh vực của người học (chỉ để chọn tình huống gần gũi, không suy ra thành tích):\n${domain}` : ""}`);
      const items = scrubItems(out.items.slice(0, input.count), ["vi", "answers"], bannedNames(input.profile));
      return { provider, items };
    }
  }
}

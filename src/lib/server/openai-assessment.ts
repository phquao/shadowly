import { z } from "zod";
import type { AccentConfig } from "@/lib/config/accents";
import { AppError } from "@/lib/server/errors";
import { getOpenAI, OPENAI_ASSESS_MODEL, toOpenAIAppError } from "@/lib/server/openai";
import { tokenize } from "@/lib/text/sentences";
import type { AssessmentResult, WordScore } from "@/lib/types";

const score = z.number().min(0).max(100);

const AssessmentSchema = z.object({
  speechDetected: z.boolean().describe("false nếu bản ghi im lặng, toàn tiếng ồn hoặc không phải câu mẫu"),
  recognizedText: z.string().describe("Những gì học viên thực sự nói, viết y như nghe được"),
  accuracy: score.describe("Độ chính xác của các âm so với giọng chuẩn của accent mục tiêu"),
  fluency: score.describe("Độ trôi chảy: tốc độ tự nhiên, không ngập ngừng, không ngắt sai chỗ, không lặp lại"),
  prosody: score.describe("Ngữ điệu: trọng âm từ, trọng âm câu, lên xuống giọng, nhịp điệu"),
  words: z
    .array(
      z.object({
        word: z.string().describe("Một từ của câu mẫu, đúng thứ tự"),
        accuracy: score,
        errorType: z.enum(["None", "Mispronunciation", "Omission", "UnexpectedBreak"]),
        phonemes: z
          .array(z.object({ phoneme: z.string().describe("Một âm IPA"), score }))
          .describe("Chỉ điền cho từ có accuracy < 80: các âm IPA chuẩn theo accent mục tiêu, kèm điểm từng âm. Từ đọc tốt (≥ 80) để mảng rỗng."),
      }),
    )
    .describe("Mỗi từ của câu mẫu đúng một lần, theo thứ tự, kể cả từ bị bỏ sót"),
});

type OpenAIAssessment = z.infer<typeof AssessmentSchema>;

const TOOL_NAME = "submit_assessment";

/** JSON Schema cho function calling (gpt-audio chưa hỗ trợ Structured Outputs). */
const parameters = (() => {
  const schema = z.toJSONSchema(AssessmentSchema) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
})();

const ACCENT_NAME: Record<AccentConfig["id"], string> = {
  "en-US": "American",
  "en-GB": "British (Southern Standard British / RP)",
  "en-AU": "Australian",
  "en-CA": "Canadian",
};

function systemPrompt(accent: AccentConfig) {
  return `You are a strict but fair English pronunciation examiner, like a speech-assessment engine.
The learner is Vietnamese and is shadowing a reference sentence in ${ACCENT_NAME[accent.id]} English (${accent.id}).
Listen to the learner's recording and grade it against the reference text and that target accent.

Scoring scale for every score (0–100):
- 90–100: native-like for ${accent.id}
- 75–89: clearly understandable, minor accent
- 60–74: noticeable errors, still understandable
- 40–59: several errors that hurt understanding
- 0–39: wrong, missing or unintelligible

Rules:
- Grade only what you actually hear. Do not reward words that are missing or mumbled.
- words: list EVERY word of the reference text exactly once, in order, spelled as in the reference.
  - Not spoken at all → errorType "Omission", accuracy 0.
  - Clearly wrong sound(s) → "Mispronunciation" (accuracy usually below 60).
  - An unnatural pause right before the word → "UnexpectedBreak".
  - Otherwise "None".
- phonemes: ONLY for words with accuracy below 80 — the canonical ${accent.id} IPA phonemes of that word, one entry per phoneme, each scored by how well the learner produced it. For words at 80 or above return an empty array (keeps the answer short and fast).
  Watch for typical Vietnamese-speaker issues: dropped final consonants (/t/, /d/, /s/, /z/, /k/), consonant clusters, /θ/ /ð/, /ʃ/ vs /s/, /r/ vs /l/, vowel length, missing word stress.
- If the recording is silent, noise only, or clearly not the reference sentence, set speechDetected to false.
Always answer by calling ${TOOL_NAME}.`;
}

function clamp(value: number) {
  return Math.round(Math.min(100, Math.max(0, value)));
}

function toResult(raw: OpenAIAssessment, referenceText: string): AssessmentResult {
  const words: WordScore[] = raw.words.map((w) => ({
    word: w.word,
    accuracy: w.errorType === "Omission" ? 0 : clamp(w.accuracy),
    errorType: w.errorType,
    phonemes: w.errorType === "Omission" ? [] : w.phonemes.map((p) => ({ phoneme: p.phoneme, score: clamp(p.score) })),
  }));

  // Đầy đủ và điểm tổng tự tính để ổn định hơn so với để model tự cho điểm.
  const expectedWords = tokenize(referenceText).filter((t) => t.isWord).length || 1;
  const spoken = words.filter((w) => w.errorType !== "Omission").length;
  const completeness = clamp((Math.min(spoken, expectedWords) / expectedWords) * 100);
  const accuracy = clamp(raw.accuracy);
  const fluency = clamp(raw.fluency);
  const prosody = clamp(raw.prosody);

  return {
    scores: {
      pronunciation: clamp(accuracy * 0.4 + fluency * 0.2 + completeness * 0.2 + prosody * 0.2),
      accuracy,
      fluency,
      completeness,
      prosody,
    },
    words,
    recognizedText: raw.recognizedText,
    phonemeAlphabet: "IPA",
    assessedAt: new Date().toISOString(),
  };
}

/** Số yêu cầu gửi ngay từ đầu (ASSESS_OPENAI_PARALLEL, 1–3, mặc định 2). */
const PARALLEL = Math.max(1, Math.min(3, Number(process.env.ASSESS_OPENAI_PARALLEL) || 2));
/** Sau HEDGE_MS mà chưa có kết quả thì gửi thêm 1 yêu cầu dự phòng. */
const HEDGE_MS = 12_000;
/** Tổng thời gian chờ tối đa và tổng số yêu cầu tối đa cho một lần chấm. */
const DEADLINE_MS = 50_000;
const MAX_ATTEMPTS = 4;

/** Lỗi tạm thời từ proxy (quá tải, hết giờ, body rỗng/sai) → thử lại. */
class RetryableError extends Error {}

/**
 * Chấm phát âm bằng model nghe được audio của OpenAI.
 * Proxy OpenAI-compatible có lúc trả lời 9 s, có lúc 30–60 s hoặc trả body lỗi "overloaded".
 * Để nhanh và ổn định: gửi PARALLEL yêu cầu cùng lúc, lấy kết quả hợp lệ đầu tiên rồi huỷ phần còn lại;
 * yêu cầu nào lỗi tạm thời thì gửi bù, chậm quá HEDGE_MS thì gửi thêm 1 (tối đa MAX_ATTEMPTS, DEADLINE_MS).
 * @param wav audio WAV PCM 16-bit mono (client đã chuyển về 16 kHz)
 */
export async function assessWithOpenAI(wav: Buffer, referenceText: string, accent: AccentConfig): Promise<AssessmentResult> {
  const audio = wav.toString("base64");

  const once = async (signal: AbortSignal): Promise<OpenAIAssessment> => {
    let completion: unknown;
    try {
      completion = await getOpenAI().chat.completions.create(
        {
          model: OPENAI_ASSESS_MODEL,
          modalities: ["text"],
          temperature: 0.2,
          messages: [
            { role: "system", content: systemPrompt(accent) },
            {
              role: "user",
              content: [
                { type: "text", text: `Reference text: "${referenceText}"` },
                { type: "input_audio", input_audio: { data: audio, format: "wav" } },
              ],
            },
          ],
          tools: [
            {
              type: "function",
              function: { name: TOOL_NAME, description: "Submit the pronunciation assessment.", parameters },
            },
          ],
          tool_choice: { type: "function", function: { name: TOOL_NAME } },
        },
        { signal, maxRetries: 0 },
      );
    } catch (error) {
      if (signal.aborted) throw new RetryableError("đã huỷ");
      const appError = toOpenAIAppError(error);
      if (appError.status === 502) throw new RetryableError(error instanceof Error ? error.message : appError.message);
      throw appError;
    }

    const c = completion as {
      choices?: { message?: { tool_calls?: { type: string; function?: { arguments?: string } }[] } }[];
      error?: { message?: string };
    };
    const message = c.choices?.[0]?.message;
    if (!message) throw new RetryableError(c.error?.message || "phản hồi rỗng");
    const call = message.tool_calls?.[0];
    const args = call?.type === "function" ? call.function?.arguments : undefined;
    if (!args) throw new RetryableError("không có điểm");
    try {
      return AssessmentSchema.parse(JSON.parse(args));
    } catch (error) {
      console.error("Kết quả chấm của OpenAI không đúng định dạng", error, args);
      throw new RetryableError("kết quả sai định dạng");
    }
  };

  const parsed = await race(once);
  if (!parsed.speechDetected || !parsed.recognizedText.trim()) {
    throw new AppError("Không nghe rõ bạn đọc câu mẫu. Thử nói to, gần mic và đọc đúng câu nhé.", 422);
  }
  return toResult(parsed, referenceText);
}

/** Chạy `once` theo kiểu "đua": kết quả hợp lệ đầu tiên thắng; lỗi AppError (cấu hình, quyền, 4xx) dừng ngay. */
function race<T>(once: (signal: AbortSignal) => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const ctl = new AbortController();
    let started = 0;
    let pending = 0;
    let settled = false;
    let upstream = "";
    const end = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      clearTimeout(hedge);
      ctl.abort(); // huỷ các yêu cầu còn chạy
      fn();
    };
    const giveUp = () =>
      end(() => reject(new AppError(`Máy chấm đang quá tải${upstream ? ` (${upstream})` : ""}. Thử ghi âm lại sau ít phút nhé.`, 503)));
    const launch = () => {
      started++;
      pending++;
      once(ctl.signal).then(
        (value) => end(() => resolve(value)),
        (error: unknown) => {
          pending--;
          if (settled) return;
          if (error instanceof AppError) return end(() => reject(error));
          upstream = error instanceof Error ? error.message : String(error);
          console.warn(`[assess] yêu cầu ${started}/${MAX_ATTEMPTS} lỗi — ${upstream}`);
          if (started < MAX_ATTEMPTS) launch();
          else if (pending === 0) giveUp();
        },
      );
    };
    const deadline = setTimeout(giveUp, DEADLINE_MS);
    const hedge = setTimeout(() => {
      if (!settled && started < MAX_ATTEMPTS) launch();
    }, HEDGE_MS);
    for (let i = 0; i < PARALLEL; i++) launch();
  });
}

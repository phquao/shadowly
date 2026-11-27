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
          .describe("Các âm IPA chuẩn của từ theo accent mục tiêu, kèm điểm từng âm"),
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
- phonemes: the canonical ${accent.id} IPA phonemes of that word, one entry per phoneme, each scored by how well the learner produced it.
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

/**
 * Chấm phát âm bằng model nghe được audio của OpenAI.
 * @param wav audio WAV PCM 16-bit mono (client đã chuyển về 16 kHz)
 */
export async function assessWithOpenAI(wav: Buffer, referenceText: string, accent: AccentConfig): Promise<AssessmentResult> {
  let args: string | undefined;
  try {
    const completion = await getOpenAI().chat.completions.create({
      model: OPENAI_ASSESS_MODEL,
      modalities: ["text"],
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt(accent) },
        {
          role: "user",
          content: [
            { type: "text", text: `Reference text: "${referenceText}"` },
            { type: "input_audio", input_audio: { data: wav.toString("base64"), format: "wav" } },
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
    });

    const call = completion.choices[0]?.message.tool_calls?.[0];
    args = call?.type === "function" ? call.function.arguments : undefined;
  } catch (error) {
    throw toOpenAIAppError(error);
  }

  if (!args) throw new AppError("OpenAI không trả về điểm. Thử ghi âm lại nhé.", 502);

  let parsed: OpenAIAssessment;
  try {
    parsed = AssessmentSchema.parse(JSON.parse(args));
  } catch (error) {
    console.error("Kết quả chấm của OpenAI không đúng định dạng", error, args);
    throw new AppError("Kết quả chấm điểm bị lỗi định dạng. Thử lại nhé.", 502);
  }

  if (!parsed.speechDetected) {
    throw new AppError("Không nghe rõ bạn đọc câu mẫu. Thử nói to, gần mic và đọc đúng câu nhé.", 422);
  }
  return toResult(parsed, referenceText);
}

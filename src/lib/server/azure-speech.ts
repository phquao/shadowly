import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { WebsocketMessageAdapter } from "microsoft-cognitiveservices-speech-sdk/distrib/lib/src/common.browser/WebsocketMessageAdapter.js";
import { normalizeWord, tokenize } from "@/lib/text/sentences";
import type { AccentConfig } from "@/lib/config/accents";
import { AppError } from "@/lib/server/errors";
import type {
  AssessmentResult,
  PhonemeScore,
  TtsResponse,
  WordErrorType,
  WordScore,
  WordTiming,
} from "@/lib/types";

// Node 22+ có sẵn WebSocket kiểu trình duyệt, không gửi được header chứa key, nên SDK bị từ chối kết nối
// ("Unable to contact server. StatusCode: 1006"). Buộc SDK dùng gói `ws` của Node.
WebsocketMessageAdapter.forceNpmWebSocket = true;

/** Azure trả thời gian theo đơn vị tick = 100 nano giây. */
const TICKS_PER_MS = 10_000;

function createSpeechConfig(): sdk.SpeechConfig {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) {
    throw new AppError("Chưa cấu hình AZURE_SPEECH_KEY và AZURE_SPEECH_REGION trong .env.local.", 500);
  }
  return sdk.SpeechConfig.fromSubscription(key, region);
}

/**
 * Đảm bảo textOffset trỏ đúng vào câu gốc (phòng khi Azure tính offset theo SSML nội bộ),
 * để client cắt câu tô màu karaoke chính xác.
 */
function alignToText(text: string, words: WordTiming[]): WordTiming[] {
  const lower = text.toLowerCase();
  let cursor = 0;
  const aligned: WordTiming[] = [];
  for (const word of words) {
    const exact = word.textOffset >= cursor && text.slice(word.textOffset, word.textOffset + word.text.length) === word.text;
    const index = exact ? word.textOffset : lower.indexOf(word.text.toLowerCase(), cursor);
    if (index < 0) continue;
    cursor = index + word.text.length;
    aligned.push({ ...word, textOffset: index, length: word.text.length });
  }
  return aligned;
}

export function synthesizeSpeech(text: string, voiceId: string): Promise<TtsResponse> {
  const config = createSpeechConfig();
  config.speechSynthesisVoiceName = voiceId;
  config.speechSynthesisOutputFormat = sdk.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3;

  // audioConfig = null: không phát ra loa, lấy dữ liệu audio từ kết quả.
  const synthesizer = new sdk.SpeechSynthesizer(config, null);
  const words: WordTiming[] = [];

  synthesizer.wordBoundary = (_sender, event) => {
    if (event.boundaryType !== sdk.SpeechSynthesisBoundaryType.Word) return;
    words.push({
      text: event.text,
      offsetMs: event.audioOffset / TICKS_PER_MS,
      durationMs: event.duration / TICKS_PER_MS,
      textOffset: event.textOffset,
      length: event.wordLength,
    });
  };

  return new Promise((resolve, reject) => {
    synthesizer.speakTextAsync(
      text,
      (result) => {
        synthesizer.close();
        if (result.reason !== sdk.ResultReason.SynthesizingAudioCompleted) {
          reject(new AppError(`Azure không sinh được audio: ${result.errorDetails}`, 502));
          return;
        }
        resolve({
          audioBase64: Buffer.from(result.audioData).toString("base64"),
          mimeType: "audio/mpeg",
          durationMs: result.audioDuration / TICKS_PER_MS,
          words: alignToText(text, words),
        });
      },
      (error) => {
        synthesizer.close();
        reject(new AppError(`Azure không sinh được audio: ${error}`, 502));
      },
    );
  });
}

/** Phần JSON chi tiết Azure Pronunciation Assessment trả về (chỉ các trường dùng tới). */
interface AzurePronunciationJson {
  DisplayText?: string;
  NBest?: Array<{
    PronunciationAssessment?: {
      AccuracyScore?: number;
      FluencyScore?: number;
      CompletenessScore?: number;
      PronScore?: number;
      ProsodyScore?: number;
    };
    Words?: Array<{
      Word: string;
      PronunciationAssessment?: { AccuracyScore?: number; ErrorType?: WordErrorType };
      Phonemes?: Array<{ Phoneme: string; PronunciationAssessment?: { AccuracyScore?: number } }>;
    }>;
  }>;
}

function recognizeOnce(recognizer: sdk.SpeechRecognizer): Promise<sdk.SpeechRecognitionResult> {
  return new Promise((resolve, reject) => {
    recognizer.recognizeOnceAsync(
      (result) => resolve(result),
      (error) => reject(new AppError(`Azure không chấm được điểm: ${error}`, 502)),
    );
  });
}

/**
 * Chấm phát âm một câu.
 * @param wav audio WAV PCM 16-bit mono (client đã chuyển về 16 kHz)
 */
export async function assessPronunciation(
  wav: Buffer,
  referenceText: string,
  accent: AccentConfig,
): Promise<AssessmentResult> {
  const config = createSpeechConfig();
  config.speechRecognitionLanguage = accent.id;
  // Mặc định SDK chỉ gửi nhanh 5 giây đầu rồi giảm tốc như đang thu trực tiếp; bản ghi đã có sẵn nên gửi hết một lần.
  // (Tên thuộc tính viết thiếu chữ "e" đúng như trong SDK.)
  config.setProperty("SPEECH-TransmitLengthBeforThrottleMs", "60000");

  const audioConfig = sdk.AudioConfig.fromWavFileInput(wav);
  const recognizer = new sdk.SpeechRecognizer(config, audioConfig);

  const assessment = new sdk.PronunciationAssessmentConfig(
    referenceText,
    sdk.PronunciationAssessmentGradingSystem.HundredMark,
    sdk.PronunciationAssessmentGranularity.Phoneme,
    true,
  );
  const phonemeAlphabet = accent.assessment.ipa ? "IPA" : "SAPI";
  assessment.phonemeAlphabet = phonemeAlphabet;
  assessment.enableProsodyAssessment = accent.assessment.prosody;
  assessment.applyTo(recognizer);

  try {
    const result = await recognizeOnce(recognizer);

    if (result.reason === sdk.ResultReason.NoMatch) {
      throw new AppError("Không nghe rõ giọng của bạn. Thử nói to và gần mic hơn nhé.", 422);
    }
    if (result.reason === sdk.ResultReason.Canceled) {
      const details = sdk.CancellationDetails.fromResult(result);
      throw new AppError(`Azure đã huỷ yêu cầu chấm điểm: ${details.errorDetails}`, 502);
    }

    const raw = result.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult);
    const json = JSON.parse(raw) as AzurePronunciationJson;
    const best = json.NBest?.[0];
    const scores = best?.PronunciationAssessment;
    if (!best || !scores) {
      throw new AppError("Azure không trả về điểm phát âm. Thử ghi âm lại nhé.", 502);
    }

    const words: WordScore[] = (best.Words ?? []).map((w) => ({
      word: w.Word,
      accuracy: Math.round(w.PronunciationAssessment?.AccuracyScore ?? 0),
      errorType: w.PronunciationAssessment?.ErrorType ?? "None",
      phonemes: (w.Phonemes ?? []).map<PhonemeScore>((p) => ({
        phoneme: p.Phoneme,
        score: Math.round(p.PronunciationAssessment?.AccuracyScore ?? 0),
      })),
    }));

    return {
      scores: {
        pronunciation: Math.round(scores.PronScore ?? 0),
        accuracy: Math.round(scores.AccuracyScore ?? 0),
        fluency: Math.round(scores.FluencyScore ?? 0),
        completeness: Math.round(scores.CompletenessScore ?? 0),
        prosody: typeof scores.ProsodyScore === "number" ? Math.round(scores.ProsodyScore) : null,
      },
      words,
      recognizedText: json.DisplayText ?? result.text ?? "",
      phonemeAlphabet,
      assessedAt: new Date().toISOString(),
    };
  } finally {
    recognizer.close();
  }
}

/** Dài hơn mức này mà Azure chưa trả hết kết quả thì coi như lỗi (bản ghi tối đa 2 phút). */
const PASSAGE_TIMEOUT_MS = 90_000;

type AzureSegment = NonNullable<AzurePronunciationJson["NBest"]>[number];

/** Nhận dạng liên tục: Azure cắt bản ghi dài thành nhiều đoạn, mỗi đoạn trả một kết quả. */
function recognizeAll(recognizer: sdk.SpeechRecognizer): Promise<{ segments: AzureSegment[]; text: string }> {
  return new Promise((resolve, reject) => {
    const segments: AzureSegment[] = [];
    const texts: string[] = [];
    let settled = false;
    const finish = (error?: AppError) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      recognizer.stopContinuousRecognitionAsync(
        () => (error ? reject(error) : resolve({ segments, text: texts.join(" ") })),
        () => (error ? reject(error) : resolve({ segments, text: texts.join(" ") })),
      );
    };
    const timer = setTimeout(() => finish(new AppError("Azure chấm quá lâu. Thử ghi âm lại nhé.", 504)), PASSAGE_TIMEOUT_MS);

    recognizer.recognized = (_, event) => {
      if (event.result.reason !== sdk.ResultReason.RecognizedSpeech) return;
      const raw = event.result.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult);
      const json = JSON.parse(raw) as AzurePronunciationJson;
      const best = json.NBest?.[0];
      if (!best?.PronunciationAssessment) return;
      segments.push(best);
      texts.push(json.DisplayText ?? event.result.text ?? "");
    };
    recognizer.canceled = (_, event) => {
      // Hết file audio cũng báo "canceled" với lý do EndOfStream: đó là kết thúc bình thường.
      if (event.reason === sdk.CancellationReason.Error) {
        finish(new AppError(`Azure đã huỷ yêu cầu chấm điểm: ${event.errorDetails}`, 502));
      } else finish();
    };
    recognizer.sessionStopped = () => finish();
    recognizer.startContinuousRecognitionAsync(undefined, (error) =>
      finish(new AppError(`Azure không chấm được điểm: ${error}`, 502)),
    );
  });
}

/**
 * Ghép từ đã đọc với đoạn văn gốc (chuỗi con chung dài nhất):
 * từ gốc không được đọc thành "Omission", từ đọc thừa thành "Insertion".
 */
function alignToReference(referenceText: string, spoken: WordScore[]): { words: WordScore[]; matched: number; total: number } {
  const reference = tokenize(referenceText).filter((t) => t.isWord).map((t) => t.text);
  const a = reference.map(normalizeWord);
  const b = spoken.map((w) => normalizeWord(w.word));
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const words: WordScore[] = [];
  let i = 0;
  let j = 0;
  let matched = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      words.push({ ...spoken[j], errorType: spoken[j].errorType === "Insertion" ? "None" : spoken[j].errorType });
      matched++;
      i++;
      j++;
    } else if (j < b.length && (i === a.length || lcs[i][j + 1] >= lcs[i + 1][j])) {
      words.push({ ...spoken[j], errorType: "Insertion" });
      j++;
    } else {
      words.push({ word: reference[i], accuracy: 0, errorType: "Omission", phonemes: [] });
      i++;
    }
  }
  return { words, matched, total: a.length };
}

const average = (values: number[], weights: number[]) => {
  const total = weights.reduce((sum, w) => sum + w, 0);
  return total > 0 ? values.reduce((sum, v, i) => sum + v * weights[i], 0) / total : 0;
};

/**
 * Chấm phát âm cả đoạn văn (bản ghi dài hơn 30 giây) bằng nhận dạng liên tục.
 * Điểm từng tiêu chí gộp từ các đoạn Azure trả về, theo cách tính trong ví dụ của Microsoft.
 * @param wav audio WAV PCM 16-bit mono 16 kHz
 */
export async function assessPassagePronunciation(
  wav: Buffer,
  referenceText: string,
  accent: AccentConfig,
): Promise<AssessmentResult> {
  const config = createSpeechConfig();
  config.speechRecognitionLanguage = accent.id;
  config.setProperty("SPEECH-TransmitLengthBeforThrottleMs", "180000");

  const recognizer = new sdk.SpeechRecognizer(config, sdk.AudioConfig.fromWavFileInput(wav));
  const assessment = new sdk.PronunciationAssessmentConfig(
    referenceText,
    sdk.PronunciationAssessmentGradingSystem.HundredMark,
    sdk.PronunciationAssessmentGranularity.Phoneme,
    true,
  );
  const phonemeAlphabet = accent.assessment.ipa ? "IPA" : "SAPI";
  assessment.phonemeAlphabet = phonemeAlphabet;
  assessment.enableProsodyAssessment = accent.assessment.prosody;
  assessment.applyTo(recognizer);

  try {
    const { segments, text } = await recognizeAll(recognizer);
    if (segments.length === 0) {
      throw new AppError("Không nghe rõ giọng của bạn. Thử nói to và gần mic hơn nhé.", 422);
    }

    // Mỗi đoạn tự đánh dấu "bỏ sót" so với cả đoạn văn nên không dùng được; chỉ lấy các từ thật sự đã đọc rồi tự ghép lại.
    const spoken: WordScore[] = segments.flatMap((segment) =>
      (segment.Words ?? [])
        .filter((w) => w.PronunciationAssessment?.ErrorType !== "Omission")
        .map((w) => ({
          word: w.Word,
          accuracy: Math.round(w.PronunciationAssessment?.AccuracyScore ?? 0),
          errorType: w.PronunciationAssessment?.ErrorType ?? "None",
          phonemes: (w.Phonemes ?? []).map<PhonemeScore>((p) => ({
            phoneme: p.Phoneme,
            score: Math.round(p.PronunciationAssessment?.AccuracyScore ?? 0),
          })),
        })),
    );
    const { words, matched, total } = alignToReference(referenceText, spoken);

    const weights = segments.map((s) => Math.max(1, (s.Words ?? []).length));
    const scored = words.filter((w) => w.errorType !== "Insertion");
    const accuracy = scored.length ? scored.reduce((sum, w) => sum + w.accuracy, 0) / scored.length : 0;
    const fluency = average(segments.map((s) => s.PronunciationAssessment?.FluencyScore ?? 0), weights);
    const completeness = total ? Math.min(100, (matched / total) * 100) : 0;
    const withProsody = segments.filter((s) => typeof s.PronunciationAssessment?.ProsodyScore === "number");
    const prosody = withProsody.length
      ? average(
          withProsody.map((s) => s.PronunciationAssessment?.ProsodyScore ?? 0),
          withProsody.map((s) => Math.max(1, (s.Words ?? []).length)),
        )
      : null;

    // Điểm tổng: tiêu chí thấp nhất nặng nhất, như công thức trong ví dụ chấm đoạn dài của Microsoft.
    const parts = [accuracy, fluency, completeness, ...(prosody === null ? [] : [prosody])].sort((x, y) => x - y);
    const pronunciation =
      prosody === null
        ? parts[0] * 0.6 + parts[1] * 0.2 + parts[2] * 0.2
        : parts[0] * 0.4 + parts[1] * 0.2 + parts[2] * 0.2 + parts[3] * 0.2;

    return {
      scores: {
        pronunciation: Math.round(pronunciation),
        accuracy: Math.round(accuracy),
        fluency: Math.round(fluency),
        completeness: Math.round(completeness),
        prosody: prosody === null ? null : Math.round(prosody),
      },
      words,
      recognizedText: text,
      phonemeAlphabet,
      assessedAt: new Date().toISOString(),
    };
  } finally {
    recognizer.close();
  }
}

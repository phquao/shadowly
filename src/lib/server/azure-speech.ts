import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { WebsocketMessageAdapter } from "microsoft-cognitiveservices-speech-sdk/distrib/lib/src/common.browser/WebsocketMessageAdapter.js";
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

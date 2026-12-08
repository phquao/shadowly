import type { AccentId, AssessmentResult, SessionFeedback, TtsResponse } from "@/lib/types";
import type { FeedbackRequest } from "@/lib/server/feedback/schema";

async function readJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error ?? "Có lỗi xảy ra. Thử lại nhé.");
  }
  return body as T;
}

export async function requestTts(text: string, voiceId: string): Promise<TtsResponse> {
  const response = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voiceId }),
  });
  return readJson<TtsResponse>(response);
}

/** Phiên âm Anh Mỹ của một từ; null khi từ điển không có từ đó. */
export async function requestIpa(word: string): Promise<string | null> {
  const response = await fetch(`/api/ipa?word=${encodeURIComponent(word)}`);
  return (await readJson<{ ipa: string | null }>(response)).ipa;
}

export async function requestAssessment(
  wav: Blob,
  referenceText: string,
  accent: AccentId,
  mode: "sentence" | "passage" = "sentence",
): Promise<AssessmentResult> {
  const form = new FormData();
  form.append("audio", wav, "recording.wav");
  form.append("referenceText", referenceText);
  form.append("accent", accent);
  form.append("mode", mode);
  const response = await fetch("/api/assess", { method: "POST", body: form });
  return readJson<AssessmentResult>(response);
}

export async function requestFeedback(payload: FeedbackRequest): Promise<SessionFeedback> {
  const response = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readJson<SessionFeedback>(response);
}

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

export async function requestAssessment(
  wav: Blob,
  referenceText: string,
  accent: AccentId,
): Promise<AssessmentResult> {
  const form = new FormData();
  form.append("audio", wav, "recording.wav");
  form.append("referenceText", referenceText);
  form.append("accent", accent);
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

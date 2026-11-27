import { encodeWav } from "@/lib/audio/wav";

/** 22,05 kHz mono đủ nghe rõ giọng nói; 5 phút ≈ 13 MB WAV. */
const EXTRACT_SAMPLE_RATE = 22_050;

const VIDEO_EXTENSION = /\.(mp4|mov|m4v|webm)$/i;

export function isVideoFile(file: File): boolean {
  return file.type.startsWith("video/") || (!file.type.startsWith("audio/") && VIDEO_EXTENSION.test(file.name));
}

export interface ExtractedAudio {
  file: File;
  durationMs: number;
}

/**
 * Tách âm thanh từ file video (MP4, MOV, WebM) ngay trên trình duyệt:
 * giải mã track audio bằng Web Audio API rồi lưu lại thành WAV mono.
 * Phần hình bị bỏ đi nên file lưu trong trình duyệt nhỏ hơn nhiều.
 */
export async function extractAudioFromVideo(video: File, maxDurationMs: number): Promise<ExtractedAudio> {
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await video.arrayBuffer());
  } catch {
    throw new Error("Không tách được âm thanh: video không có tiếng hoặc trình duyệt không hỗ trợ định dạng này.");
  } finally {
    await context.close();
  }

  const durationMs = decoded.duration * 1000;
  if (durationMs > maxDurationMs) {
    throw new Error(`Video dài hơn ${maxDurationMs / 60_000} phút, hãy cắt ngắn bớt nhé.`);
  }

  // OfflineAudioContext 1 kênh tự trộn stereo về mono và đổi tần số lấy mẫu.
  const length = Math.max(1, Math.ceil(decoded.duration * EXTRACT_SAMPLE_RATE));
  const offline = new OfflineAudioContext(1, length, EXTRACT_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();

  const name = `${video.name.replace(/\.[^.]+$/, "")}.wav`;
  const wav = encodeWav(rendered.getChannelData(0), EXTRACT_SAMPLE_RATE);
  return { file: new File([wav], name, { type: "audio/wav" }), durationMs };
}

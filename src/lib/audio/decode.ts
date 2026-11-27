export const ANALYSIS_SAMPLE_RATE = 16_000;

export interface DecodedAudio {
  /** PCM mono 16 kHz, giá trị -1..1 */
  samples: Float32Array;
  sampleRate: number;
  durationMs: number;
}

/**
 * Giải mã file audio (mp3, m4a, wav, webm…) bằng Web Audio API rồi trộn về mono 16 kHz.
 * 16 kHz là định dạng Whisper và Azure Speech cùng dùng.
 */
export async function decodeToMono16k(blob: Blob): Promise<DecodedAudio> {
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await blob.arrayBuffer());
  } finally {
    await context.close();
  }

  const length = Math.max(1, Math.ceil(decoded.duration * ANALYSIS_SAMPLE_RATE));
  // OfflineAudioContext 1 kênh tự trộn stereo về mono và resample.
  const offline = new OfflineAudioContext(1, length, ANALYSIS_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();

  return {
    samples: rendered.getChannelData(0),
    sampleRate: ANALYSIS_SAMPLE_RATE,
    durationMs: decoded.duration * 1000,
  };
}

/** Độ lớn đỉnh của từng cột để vẽ sóng âm, chuẩn hoá về 0..1. */
export function computePeaks(samples: Float32Array, bars: number): number[] {
  const size = Math.max(1, Math.floor(samples.length / bars));
  const peaks: number[] = [];
  for (let b = 0; b < bars; b++) {
    let sum = 0;
    const start = b * size;
    const end = Math.min(samples.length, start + size);
    for (let i = start; i < end; i++) sum += samples[i] * samples[i];
    peaks.push(Math.sqrt(sum / Math.max(1, end - start)));
  }
  const max = Math.max(...peaks, 1e-6);
  return peaks.map((p) => p / max);
}

/**
 * Ước lượng thời lượng có giọng nói trong WAV PCM 16-bit mono (định dạng client gửi lên).
 * Model chấm bằng audio (OpenAI/Gemini) vẫn "chấm" được 80–90 điểm cho bản ghi im lặng,
 * nên server tự kiểm tra trước: không đủ giọng nói thì báo lỗi, không gọi model.
 *
 * Cách làm: chia khung 20 ms, tính RMS; khung "có tiếng" khi RMS vượt ngưỡng tuyệt đối
 * (tiếng nói thường ≥ 0,012 dù nói nhỏ) và vượt hẳn mức ồn nền (phân vị 20%) — để tiếng ồn đều
 * như quạt, máy lạnh, nhiễu mic không bị tính là giọng nói.
 */

const FRAME_MS = 20;
const MIN_RMS = 0.012;
const NOISE_FACTOR = 3;

interface PcmInfo {
  sampleRate: number;
  channels: number;
  dataOffset: number;
  dataLength: number;
}

function readPcm(wav: Buffer): PcmInfo | null {
  if (wav.length < 44 || wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") return null;
  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let bits = 0;
  while (offset + 8 <= wav.length) {
    const id = wav.toString("ascii", offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      channels = wav.readUInt16LE(body + 2);
      sampleRate = wav.readUInt32LE(body + 4);
      bits = wav.readUInt16LE(body + 14);
    } else if (id === "data") {
      if (bits !== 16 || !sampleRate || !channels) return null;
      return { sampleRate, channels, dataOffset: body, dataLength: Math.min(size, wav.length - body) };
    }
    offset = body + size + (size % 2);
  }
  return null;
}

/** Số ms có giọng nói; `null` nếu không đọc được WAV (khi đó bỏ qua kiểm tra). */
export function voicedMs(wav: Buffer): number | null {
  const pcm = readPcm(wav);
  if (!pcm) return null;
  const stride = 2 * pcm.channels;
  const frameSamples = Math.max(1, Math.round((pcm.sampleRate * FRAME_MS) / 1000));
  const totalSamples = Math.floor(pcm.dataLength / stride);

  const rms: number[] = [];
  for (let start = 0; start + frameSamples <= totalSamples; start += frameSamples) {
    let sum = 0;
    for (let i = start; i < start + frameSamples; i++) {
      const v = wav.readInt16LE(pcm.dataOffset + i * stride) / 32768;
      sum += v * v;
    }
    rms.push(Math.sqrt(sum / frameSamples));
  }
  if (rms.length === 0) return 0;

  const sorted = [...rms].sort((a, b) => a - b);
  const noiseFloor = sorted[Math.floor(sorted.length * 0.2)];
  const threshold = Math.max(MIN_RMS, noiseFloor * NOISE_FACTOR);
  return rms.filter((r) => r > threshold).length * FRAME_MS;
}

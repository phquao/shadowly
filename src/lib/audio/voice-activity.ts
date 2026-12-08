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

/** RMS từng khung 20 ms và ngưỡng "có tiếng" của bản ghi. */
function analyse(wav: Buffer, pcm: PcmInfo): { rms: number[]; threshold: number; frameSamples: number; stride: number } {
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
  const sorted = [...rms].sort((x, y) => x - y);
  const noiseFloor = sorted[Math.floor(sorted.length * 0.2)] ?? 0;
  return { rms, threshold: Math.max(MIN_RMS, noiseFloor * NOISE_FACTOR), frameSamples, stride };
}

/** Số ms có giọng nói; `null` nếu không đọc được WAV (khi đó bỏ qua kiểm tra). */
export function voicedMs(wav: Buffer): number | null {
  const pcm = readPcm(wav);
  if (!pcm) return null;
  const { rms, threshold } = analyse(wav, pcm);
  return rms.filter((r) => r > threshold).length * FRAME_MS;
}

/**
 * Cắt khoảng lặng ở đầu và cuối bản ghi, giữ lại `padMs` mỗi bên để không cụt âm đầu/cuối.
 * Bản ghi ngắn hơn thì chấm nhanh hơn và tốn ít hạn mức hơn (Azure tính theo giây audio gửi lên).
 * Không đọc được WAV hoặc không có gì để cắt thì trả lại nguyên bản.
 */
export function trimSilence(wav: Buffer, padMs = 300): Buffer {
  const pcm = readPcm(wav);
  if (!pcm) return wav;
  const { rms, threshold, frameSamples, stride } = analyse(wav, pcm);
  const first = rms.findIndex((r) => r > threshold);
  if (first < 0) return wav;
  let last = rms.length - 1;
  while (last > first && rms[last] <= threshold) last--;

  const padFrames = Math.ceil(padMs / FRAME_MS);
  const from = Math.max(0, first - padFrames) * frameSamples * stride;
  const to = Math.min(pcm.dataLength, (last + 1 + padFrames) * frameSamples * stride);
  // Cắt được chưa tới 0,2 giây thì không đáng dựng lại file
  if (pcm.dataLength - (to - from) < pcm.sampleRate * stride * 0.2) return wav;

  const data = wav.subarray(pcm.dataOffset + from, pcm.dataOffset + to);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(pcm.channels, 22);
  header.writeUInt32LE(pcm.sampleRate, 24);
  header.writeUInt32LE(pcm.sampleRate * stride, 28);
  header.writeUInt16LE(stride, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

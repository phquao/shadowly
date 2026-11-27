import type { AccentId, Voice } from "@/lib/types";

export interface AccentConfig {
  id: AccentId;
  code: string;
  label: string;
  voices: Voice[];
  assessment: {
    /** Trả ký hiệu âm dạng IPA (/klɪr/) thay vì SAPI */
    ipa: boolean;
    /** Chấm điểm ngữ điệu (Prosody) */
    prosody: boolean;
  };
}

/**
 * Danh sách accent và giọng Azure Neural TTS.
 * Muốn thêm accent (Ấn, Ireland, New Zealand...) chỉ cần thêm một mục ở đây.
 * Cờ `assessment` đang để an toàn: chỉ bật IPA và Prosody cho en-US.
 * Nếu Azure hỗ trợ thêm locale nào thì bật cờ tương ứng.
 */
export const ACCENTS: AccentConfig[] = [
  {
    id: "en-US",
    code: "US",
    label: "Anh – Mỹ",
    voices: [
      { id: "en-US-JennyNeural", name: "Jenny", gender: "female" },
      { id: "en-US-GuyNeural", name: "Guy", gender: "male" },
    ],
    assessment: { ipa: true, prosody: true },
  },
  {
    id: "en-GB",
    code: "UK",
    label: "Anh – Anh",
    voices: [
      { id: "en-GB-SoniaNeural", name: "Sonia", gender: "female" },
      { id: "en-GB-RyanNeural", name: "Ryan", gender: "male" },
    ],
    assessment: { ipa: false, prosody: false },
  },
  {
    id: "en-AU",
    code: "AU",
    label: "Anh – Úc",
    voices: [
      { id: "en-AU-NatashaNeural", name: "Natasha", gender: "female" },
      { id: "en-AU-WilliamNeural", name: "William", gender: "male" },
    ],
    assessment: { ipa: false, prosody: false },
  },
  {
    id: "en-CA",
    code: "CA",
    label: "Anh – Canada",
    voices: [
      { id: "en-CA-ClaraNeural", name: "Clara", gender: "female" },
      { id: "en-CA-LiamNeural", name: "Liam", gender: "male" },
    ],
    assessment: { ipa: false, prosody: false },
  },
];

export function getAccent(id: AccentId): AccentConfig {
  const accent = ACCENTS.find((a) => a.id === id);
  if (!accent) throw new Error(`Accent không hợp lệ: ${id}`);
  return accent;
}

export function isAccentId(value: unknown): value is AccentId {
  return ACCENTS.some((a) => a.id === value);
}

export function findVoice(voiceId: string): { accent: AccentConfig; voice: Voice } | null {
  for (const accent of ACCENTS) {
    const voice = accent.voices.find((v) => v.id === voiceId);
    if (voice) return { accent, voice };
  }
  return null;
}

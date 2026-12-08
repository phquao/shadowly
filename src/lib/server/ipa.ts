import { normalizeWord } from "@/lib/text/sentences";

/**
 * Phiên âm Anh Mỹ của từng từ, tra từ CMU Pronouncing Dictionary (từ điển mở, chạy ngay trên server,
 * không gọi dịch vụ nào). CMUdict ghi âm bằng ARPAbet; ở đây đổi sang IPA theo kiểu ký hiệu của
 * các từ điển học tiếng Anh (ɑː, ɜːr, oʊ, e cho âm DRESS…).
 */

const VOWELS: Record<string, [stressed: string, unstressed: string]> = {
  AA: ["ɑː", "ɑː"],
  AE: ["æ", "æ"],
  AH: ["ʌ", "ə"],
  AO: ["ɔː", "ɔː"],
  AW: ["aʊ", "aʊ"],
  AY: ["aɪ", "aɪ"],
  EH: ["e", "e"],
  ER: ["ɜːr", "ər"],
  EY: ["eɪ", "eɪ"],
  IH: ["ɪ", "ɪ"],
  IY: ["iː", "i"],
  OW: ["oʊ", "oʊ"],
  OY: ["ɔɪ", "ɔɪ"],
  UH: ["ʊ", "ʊ"],
  UW: ["uː", "u"],
};

const CONSONANTS: Record<string, string> = {
  B: "b", CH: "tʃ", D: "d", DH: "ð", F: "f", G: "ɡ", HH: "h", JH: "dʒ", K: "k", L: "l", M: "m",
  N: "n", NG: "ŋ", P: "p", R: "r", S: "s", SH: "ʃ", T: "t", TH: "θ", V: "v", W: "w", Y: "j", Z: "z", ZH: "ʒ",
};

/** Các cụm phụ âm được phép đứng đầu âm tiết, để đặt dấu trọng âm đúng chỗ ("ɪkˈstrækt", không phải "ɪˈkstrækt"). */
const ONSETS = new Set(
  (
    "P B T D K G F V TH DH S Z SH ZH HH CH JH M N L R W Y " +
    "P_L P_R B_L B_R T_R T_W D_R D_W K_L K_R K_W G_L G_R G_W F_L F_R TH_R TH_W SH_R " +
    "S_P S_T S_K S_M S_N S_L S_W S_F S_P_L S_P_R S_T_R S_K_R S_K_W " +
    "P_Y B_Y K_Y F_Y V_Y M_Y HH_Y S_K_Y S_P_Y"
  ).split(" "),
);

export function arpabetToIpa(arpabet: string): string {
  const phones = arpabet.split(" ").map((p) => {
    const match = /^([A-Z]+)([012])?$/.exec(p);
    return { base: match?.[1] ?? p, stress: match?.[2] ?? null };
  });
  const vowelCount = phones.filter((p) => p.stress !== null).length;
  const out: string[] = phones.map((p) =>
    p.stress === null ? (CONSONANTS[p.base] ?? "") : (VOWELS[p.base]?.[p.stress === "0" ? 1 : 0] ?? ""),
  );

  // Từ một âm tiết không cần dấu trọng âm.
  if (vowelCount > 1) {
    phones.forEach((p, i) => {
      if (p.stress !== "1" && p.stress !== "2") return;
      let start = i;
      while (start > 0 && phones[start - 1].stress === null) {
        const cluster = phones.slice(start - 1, i).map((c) => c.base).join("_");
        if (!ONSETS.has(cluster)) break;
        start--;
      }
      out[start] = (p.stress === "1" ? "ˈ" : "ˌ") + out[start];
    });
  }
  return out.join("");
}

let dictionary: Promise<Record<string, string>> | null = null;

function loadDictionary() {
  dictionary ??= import("cmu-pronouncing-dictionary").then((m) => m.dictionary);
  return dictionary;
}

async function lookupOne(word: string): Promise<string | null> {
  const key = normalizeWord(word);
  if (!key) return null;
  const arpabet = (await loadDictionary())[key];
  return arpabet ? arpabetToIpa(arpabet) : null;
}

/**
 * Trả về phiên âm IPA (không kèm dấu gạch chéo) hoặc null khi từ điển không có từ này.
 * Từ ghép có gạch nối ("eco-friendly") được tra từng phần rồi ghép lại.
 */
export async function lookupIpa(word: string): Promise<string | null> {
  const whole = await lookupOne(word);
  if (whole || !word.includes("-")) return whole;
  const parts = await Promise.all(word.split("-").filter(Boolean).map(lookupOne));
  return parts.length > 1 && parts.every(Boolean) ? parts.join(" ") : null;
}

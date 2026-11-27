import type { Sentence } from "@/lib/types";

/** Intl.Segmenter tách sai sau các từ viết tắt này, cần ghép lại với câu sau. */
const ABBREVIATION = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Mt|vs|etc|e\.g|i\.e|a\.m|p\.m|U\.S|U\.K)\.$/i;

/** Tách đoạn văn thành từng câu bằng Intl.Segmenter (chạy được cả browser lẫn Node). */
export function splitSentences(passage: string): string[] {
  const normalized = passage.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  const sentences: string[] = [];
  let pending = "";
  for (const { segment } of segmenter.segment(normalized)) {
    pending += segment;
    if (ABBREVIATION.test(pending.trim())) continue;
    sentences.push(pending.trim());
    pending = "";
  }
  if (pending.trim()) sentences.push(pending.trim());

  return sentences.filter((s) => /[A-Za-z0-9]/.test(s));
}

export function toSentences(passage: string): Sentence[] {
  return splitSentences(passage).map((text, index) => ({ id: `s${index + 1}`, text }));
}

export interface TextToken {
  text: string;
  start: number;
  isWord: boolean;
}

/** Chia câu thành các token từ và khoảng trắng/dấu câu, giữ nguyên vị trí ký tự. */
export function tokenize(text: string): TextToken[] {
  const tokens: TextToken[] = [];
  const re = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;
  let last = 0;
  for (const match of text.matchAll(re)) {
    const start = match.index ?? 0;
    if (start > last) tokens.push({ text: text.slice(last, start), start: last, isWord: false });
    tokens.push({ text: match[0], start, isWord: true });
    last = start + match[0].length;
  }
  if (last < text.length) tokens.push({ text: text.slice(last), start: last, isWord: false });
  return tokens;
}

export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9']/g, "");
}

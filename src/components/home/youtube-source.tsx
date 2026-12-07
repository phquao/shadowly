"use client";

import clsx from "clsx";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccentPicker } from "@/components/home/accent-picker";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { BottomBar, ErrorNote } from "@/components/ui/screen";
import { Spinner } from "@/components/ui/spinner";
import { getAccent } from "@/lib/config/accents";
import { SENTENCE_MAX_CHARS, UPLOAD_MAX_SENTENCES, UPLOAD_TRANSCRIPT_MAX_CHARS } from "@/lib/config/practice";
import { formatDuration } from "@/lib/format";
import type { AccentId } from "@/lib/types";
import {
  buildSentences,
  cuesToWords,
  looksLikeSubtitleFile,
  parseSubtitleFile,
  wordsToLines,
  type CaptionLine,
} from "@/lib/youtube/captions";
import type { CaptionCue, CaptionKind, YouTubeLookup, YouTubeVideo } from "@/lib/youtube/types";
import { looksLikeYouTube, parseYouTubeId } from "@/lib/youtube/url";
import { usePracticeStore } from "@/store/practice-store";
import { useYouTubeStore, type YouTubeDraft } from "@/store/youtube-store";

/** Từ có mốc thời gian nằm ngoài đoạn đã chọn quá mức này thì không dùng để khớp (tránh khớp nhầm câu lặp lại). */
const RANGE_MARGIN_MS = 3000;

type Status =
  | { kind: "idle" }
  | { kind: "invalid" }
  | { kind: "loading"; videoId: string }
  | { kind: "error"; message: string; retryable: boolean; video?: YouTubeVideo }
  | { kind: "blocked"; video: YouTubeVideo }
  | { kind: "no-captions"; video: YouTubeVideo; srtError?: string }
  | { kind: "ready" };

function linesText(lines: CaptionLine[], [from, to]: [number, number]) {
  return lines
    .slice(from, to)
    .map((l) => l.text)
    .join("\n");
}

function defaultRange(count: number): [number, number] {
  return [0, Math.min(count, UPLOAD_MAX_SENTENCES)];
}

function makeDraft(link: string, video: YouTubeVideo, captionKind: CaptionKind, cues: CaptionCue[]): YouTubeDraft {
  const words = cuesToWords(cues);
  const lines = wordsToLines(words);
  const range = defaultRange(lines.length);
  return {
    link,
    video,
    captionKind,
    words,
    lines,
    range,
    text: linesText(lines, range),
  };
}

const KIND_BADGE: Record<CaptionKind, { label: string; className: string; icon: "check" | "sparkle" | "upload" }> = {
  manual: {
    label: "Phụ đề người làm",
    className: "bg-mint-100 text-mint-800",
    icon: "check",
  },
  asr: {
    label: "Phụ đề tự động",
    className: "bg-butter-100 text-butter-800",
    icon: "sparkle",
  },
  srt: {
    label: "Phụ đề từ file",
    className: "bg-sky-100 text-sky-800",
    icon: "upload",
  },
};

interface YouTubeSourceProps {
  accent: AccentId;
  onAccentChange: (accent: AccentId) => void;
}

export function YouTubeSource({ accent, onAccentChange }: YouTubeSourceProps) {
  const router = useRouter();
  const startSession = usePracticeStore((s) => s.startSession);
  const draft = useYouTubeStore((s) => s.draft);
  const setDraft = useYouTubeStore((s) => s.setDraft);
  const setReview = useYouTubeStore((s) => s.setReview);

  const [link, setLink] = useState(draft?.link ?? "");
  const [status, setStatus] = useState<Status>(draft ? { kind: "ready" } : { kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const lookup = useCallback(
    async (value: string) => {
      const videoId = parseYouTubeId(value);
      abortRef.current?.abort();
      setError(null);
      if (!videoId) {
        setStatus(value.trim() ? { kind: "invalid" } : { kind: "idle" });
        return;
      }
      const controller = new AbortController();
      abortRef.current = controller;
      setDraft(null);
      setStatus({ kind: "loading", videoId });
      try {
        const response = await fetch(`/api/youtube?url=${encodeURIComponent(value.trim())}`, {
          signal: controller.signal,
        });
        const body = (await response.json().catch(() => null)) as (YouTubeLookup & { error?: string }) | null;
        if (!response.ok || !body?.video) {
          setStatus({
            kind: "error",
            message: body?.error ?? "Chưa lấy được phụ đề. Thử lại nhé.",
            retryable: response.status >= 500 || response.status === 0,
          });
          return;
        }
        if (!body.embeddable) setStatus({ kind: "blocked", video: body.video });
        else if (!body.captions) setStatus({ kind: "no-captions", video: body.video });
        else {
          setDraft(makeDraft(value.trim(), body.video, body.captions.kind, body.captions.cues));
          setStatus({ kind: "ready" });
        }
      } catch (e) {
        if (controller.signal.aborted) return;
        setStatus({
          kind: "error",
          message:
            e instanceof Error && e.message
              ? "Mất kết nối mạng, chưa lấy được phụ đề. Thử lại nhé."
              : "Có lỗi, thử lại nhé.",
          retryable: true,
        });
      }
    },
    [setDraft],
  );

  useEffect(() => () => abortRef.current?.abort(), []);

  function changeLink(value: string) {
    setLink(value);
    // Dán link hợp lệ là tự lấy phụ đề; gõ dở thì chờ bấm "Lấy phụ đề"
    if (parseYouTubeId(value)) void lookup(value);
    else {
      abortRef.current?.abort();
      if (status.kind !== "idle" && status.kind !== "invalid") setDraft(null);
      setStatus({ kind: "idle" });
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) changeLink(text.trim());
    } catch {
      inputRef.current?.focus();
    }
  }

  function clearLink() {
    abortRef.current?.abort();
    setLink("");
    setDraft(null);
    setStatus({ kind: "idle" });
    setError(null);
    inputRef.current?.focus();
  }

  const currentVideo: YouTubeVideo | null =
    status.kind === "ready"
      ? (draft?.video ?? null)
      : status.kind === "blocked" || status.kind === "no-captions"
        ? status.video
        : status.kind === "error"
          ? (status.video ?? null)
          : null;

  function applySubtitleText(text: string, video: YouTubeVideo) {
    const cues = parseSubtitleFile(text);
    if (cues.length === 0) {
      setStatus({
        kind: "no-captions",
        video,
        srtError: "File này không có mốc thời gian. Cần file .srt hoặc .vtt.",
      });
      return;
    }
    setDraft(makeDraft(link.trim(), video, "srt", cues));
    setStatus({ kind: "ready" });
  }

  async function pickSubtitleFile(file: File | undefined) {
    if (!file || !currentVideo) return;
    applySubtitleText(await file.text(), currentVideo);
  }

  // ---------- tạo bài ----------
  const editedLines = useMemo(
    () =>
      (draft?.text ?? "")
        .split("\n")
        .map((l) => l.replace(/\s+/g, " ").trim())
        .filter((l) => /[A-Za-z0-9]/.test(l)),
    [draft?.text],
  );

  function validate(): string | null {
    if (!draft) return "Hãy dán link video YouTube trước nhé.";
    if (editedLines.length === 0) return "Ô phụ đề đang trống. Thêm ít nhất một câu nhé.";
    if (editedLines.length > UPLOAD_MAX_SENTENCES)
      return `Tối đa ${UPLOAD_MAX_SENTENCES} câu mỗi bài. Chọn đoạn ngắn hơn hoặc xoá bớt dòng.`;
    if (draft.text.length > UPLOAD_TRANSCRIPT_MAX_CHARS) return `Phụ đề tối đa ${UPLOAD_TRANSCRIPT_MAX_CHARS} ký tự.`;
    if (editedLines.some((l) => l.length > SENTENCE_MAX_CHARS)) {
      return `Có dòng dài hơn ${SENTENCE_MAX_CHARS} ký tự, hãy tách thành nhiều dòng nhé.`;
    }
    return null;
  }

  async function create() {
    const problem = validate();
    if (problem || !draft) {
      setError(problem);
      return;
    }
    const [from, to] = draft.range;
    const first = draft.lines[from];
    const last = draft.lines[Math.max(from, to - 1)];
    const lo = (first?.startMs ?? 0) - RANGE_MARGIN_MS;
    const hi = (last?.endMs ?? Infinity) + RANGE_MARGIN_MS;
    const words = draft.words.filter((w) => w.startMs >= lo && w.startMs <= hi);
    const totalMs = Math.max(draft.video.durationMs, (draft.words.at(-1)?.endMs ?? 0) + 1000);
    const sentences = buildSentences(editedLines, words.length > 0 ? words : draft.words, totalMs);

    if (sentences.some((s) => s.needsReview)) {
      setReview({
        video: draft.video,
        captionKind: draft.captionKind,
        accent,
        sentences,
      });
      router.push("/youtube");
      return;
    }
    setStarting(true);
    try {
      await startSession({
        audioSource: "youtube",
        accent,
        voiceId: getAccent(accent).voices[0].id,
        youtube: { ...draft.video, captions: draft.captionKind },
        sentences: sentences.map(({ text, startMs, endMs, words: timings }) => ({
          text,
          startMs,
          endMs,
          words: timings,
        })),
      });
      router.push("/practice");
    } catch {
      setError("Không lưu được bài luyện trên trình duyệt. Thử lại nhé.");
      setStarting(false);
    }
  }

  const loading = status.kind === "loading";

  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="youtube-link" className="text-[13px] font-bold">
          Link video YouTube
        </label>
        {currentVideo ? (
          <VideoCard video={currentVideo} onChange={clearLink} />
        ) : (
          <div
            className={clsx(
              "flex h-[52px] items-center gap-2 rounded-2xl border-2 bg-surface pr-1.5 pl-3.5 focus-within:border-lavender-600",
              status.kind === "invalid" || (status.kind === "error" && !status.retryable)
                ? "border-peach-300"
                : "border-line",
            )}
          >
            <Icon name="link" size={18} className="shrink-0 text-ink-faint" />
            <input
              ref={inputRef}
              id="youtube-link"
              type="url"
              inputMode="url"
              autoComplete="off"
              value={link}
              onChange={(e) => changeLink(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void lookup(link)}
              placeholder="Dán link youtube.com hoặc youtu.be…"
              aria-describedby="youtube-link-hint"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
            />
            {link ? (
              <button
                type="button"
                onClick={clearLink}
                aria-label="Xoá link"
                className="flex size-10 shrink-0 items-center justify-center rounded-xl text-ink-faint hover:bg-lavender-50"
              >
                <Icon name="close" size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={pasteFromClipboard}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-lavender-50 px-3 text-[13px] font-extrabold text-lavender-800 hover:bg-lavender-100"
              >
                <Icon name="clipboard" size={14} />
                Dán
              </button>
            )}
          </div>
        )}

        {status.kind === "idle" && (
          <span id="youtube-link-hint" className="text-xs text-ink-muted">
            Video có phụ đề tiếng Anh · luyện tối đa {UPLOAD_MAX_SENTENCES} câu mỗi bài · phụ đề tự động cũng dùng được
          </span>
        )}
      </div>

      {status.kind === "idle" && !link && (
        <p className="flex items-start gap-2 rounded-[14px] bg-sky-100 px-3 py-2.5 text-xs leading-normal text-sky-800">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          Tiếng phát từ trình phát YouTube ngay trong app (không tải video về). Cần mạng khi luyện.
        </p>
      )}

      {loading && (
        <div role="status" className="flex flex-col gap-2.5 rounded-[20px] bg-surface p-4">
          <span className="flex items-center gap-2 text-[13px] font-bold">
            <Spinner className="size-4 text-lavender-600" label="Đang lấy phụ đề" />
            Đang lấy phụ đề tiếng Anh…
          </span>
          <span className="h-3 rounded-md bg-track" />
          <span className="h-3 w-[85%] rounded-md bg-track" />
          <span className="h-3 w-[70%] rounded-md bg-track" />
        </div>
      )}

      {status.kind === "invalid" && (
        <Note tone="peach" icon="alert">
          {looksLikeYouTube(link)
            ? "Link này không phải một video YouTube. Dán link dạng youtube.com/watch?v=… hoặc youtu.be/…"
            : "Đây không phải link YouTube. Dán link dạng youtube.com/watch?v=… hoặc youtu.be/…"}
        </Note>
      )}

      {status.kind === "error" && (
        <>
          <Note tone="peach" icon="alert">
            {status.message}
          </Note>
          {status.retryable && (
            <Button variant="soft" tone="lavender" className="!font-extrabold" onClick={() => void lookup(link)}>
              <Icon name="replay" size={16} />
              Thử lại
            </Button>
          )}
        </>
      )}

      {status.kind === "blocked" && (
        <Note tone="peach" icon="alert">
          Chủ video đã tắt phát nhúng nên app không phát được video này. Thử video khác nhé.
        </Note>
      )}

      {status.kind === "no-captions" && (
        <div className="flex flex-col gap-2">
          <Note tone="butter" icon="info">
            Video này chưa có phụ đề tiếng Anh. Bạn có thể tải file phụ đề có mốc thời gian (.srt, .vtt) để app cắt câu.
          </Note>
          <input
            ref={fileRef}
            type="file"
            accept=".srt,.vtt,text/vtt,application/x-subrip"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void pickSubtitleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex flex-col items-center gap-1.5 rounded-[20px] border-2 border-dashed border-line bg-surface px-4 py-5 text-center hover:border-lavender-400"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-600">
              <Icon name="file" />
            </span>
            <span className="text-sm font-extrabold">Chọn file phụ đề .srt hoặc .vtt</span>
            <span className="text-xs text-ink-muted">hoặc dán nội dung .srt vào ô bên dưới</span>
          </button>
          <textarea
            rows={3}
            aria-label="Dán nội dung file .srt"
            placeholder={"1\n00:00:01,000 --> 00:00:03,500\nHello everyone…"}
            onChange={(e) => looksLikeSubtitleFile(e.target.value) && applySubtitleText(e.target.value, status.video)}
            className="resize-none rounded-[20px] border-[1.5px] border-line bg-surface px-4 py-3 font-mono text-[13px] leading-relaxed outline-none placeholder:text-ink-faint focus:border-lavender-400"
          />
          {status.srtError && (
            <span role="alert" className="text-xs font-semibold text-peach-900">
              {status.srtError}
            </span>
          )}
        </div>
      )}

      {status.kind === "ready" && draft && (
        <CaptionEditor
          draft={draft}
          lineCount={editedLines.length}
          onChange={(next) => {
            setDraft(next);
            setError(null);
          }}
        />
      )}

      {(status.kind === "ready" || status.kind === "no-captions") && (
        <AccentPicker value={accent} onChange={onAccentChange} label="Accent để chấm điểm" compact />
      )}

      {error && <ErrorNote>{error}</ErrorNote>}

      <BottomBar>
        {status.kind === "ready" ? (
          <Button size="lg" block onClick={create} disabled={starting}>
            <Icon name="scissors" size={18} strokeWidth={2.2} />
            Tạo bài luyện
          </Button>
        ) : (
          <Button size="lg" block onClick={() => void lookup(link)} disabled={loading || !link.trim()}>
            {loading ? <Spinner className="size-[18px]" label="Đang lấy phụ đề" /> : null}
            {loading ? "Đang lấy phụ đề…" : "Lấy phụ đề"}
            {!loading && <Icon name="arrow-right" size={18} strokeWidth={2.4} />}
          </Button>
        )}
      </BottomBar>
    </>
  );
}

function Note({ tone, icon, children }: { tone: "peach" | "butter"; icon: "alert" | "info"; children: ReactNode }) {
  return (
    <p
      role={tone === "peach" ? "alert" : undefined}
      className={clsx(
        "flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[13px] leading-normal",
        tone === "peach" ? "bg-peach-100 text-peach-800" : "bg-butter-100 text-butter-800",
      )}
    >
      <Icon name={icon} size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function VideoCard({ video, onChange }: { video: YouTubeVideo; onChange: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-[20px] bg-surface p-2.5">
      <div className="relative h-[63px] w-28 shrink-0 overflow-hidden rounded-xl bg-track">
        {/* Ảnh thu nhỏ của YouTube, không cần tối ưu qua next/image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg`} alt="" className="size-full object-cover" />
        {video.durationMs > 0 && (
          <span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1 text-[10px] font-bold text-white">
            {formatDuration(video.durationMs)}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 text-sm leading-snug font-extrabold">{video.title}</span>
        <span className="truncate text-xs text-ink-muted">
          {video.author}
          {video.durationMs > 0 && ` · ${formatDuration(video.durationMs)}`}
        </span>
      </div>
      <button
        type="button"
        onClick={onChange}
        className="h-9 shrink-0 rounded-[10px] bg-lavender-50 px-3 text-[13px] font-bold text-lavender-800 hover:bg-lavender-100"
      >
        Đổi link
      </button>
    </div>
  );
}

function CaptionEditor({
  draft,
  lineCount,
  onChange,
}: {
  draft: YouTubeDraft;
  lineCount: number;
  onChange: (draft: YouTubeDraft) => void;
}) {
  const badge = KIND_BADGE[draft.captionKind];
  const [from, to] = draft.range;
  const first = draft.lines[from];
  const last = draft.lines[Math.max(from, to - 1)];
  const tooMany = lineCount > UPLOAD_MAX_SENTENCES;
  const tooLong = draft.text.length > UPLOAD_TRANSCRIPT_MAX_CHARS;

  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="captions" className="text-[13px] font-bold">
            Phụ đề <span className="font-semibold text-ink-muted">· mỗi dòng một câu</span>
          </label>
          <span
            className={clsx(
              "flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-extrabold",
              badge.className,
            )}
          >
            <Icon name={badge.icon} size={12} strokeWidth={2.6} />
            {badge.label}
          </span>
        </div>
        <div
          className={clsx(
            "flex flex-col gap-2 rounded-[20px] border-[1.5px] bg-surface px-4 py-3.5 focus-within:border-lavender-400",
            tooMany || tooLong ? "border-peach-300" : "border-line",
          )}
        >
          <textarea
            id="captions"
            rows={8}
            value={draft.text}
            onChange={(e) => onChange({ ...draft, text: e.target.value })}
            aria-describedby="captions-meta"
            className="resize-y bg-transparent text-[15px] leading-relaxed text-ink outline-none"
          />
          <div id="captions-meta" className="flex justify-between text-xs text-ink-muted">
            <span className={clsx(tooMany && "font-bold text-peach-900")}>
              {lineCount} / {UPLOAD_MAX_SENTENCES} câu
              {first && last && ` · ${formatDuration(first.startMs)} – ${formatDuration(last.endMs)}`}
            </span>
            <span className={clsx(tooLong && "font-bold text-peach-900")}>
              {draft.text.length.toLocaleString("vi-VN")} / {UPLOAD_TRANSCRIPT_MAX_CHARS.toLocaleString("vi-VN")} ký tự
            </span>
          </div>
        </div>
        {draft.captionKind === "asr" ? (
          <p className="flex items-start gap-2 rounded-[14px] bg-butter-100 px-3 py-2.5 text-xs leading-normal text-butter-800">
            <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
            Phụ đề tự động có thể sai chữ và thiếu dấu câu. App đã tự ghép thành câu, bạn đọc lại và sửa trước khi luyện
            nhé.
          </p>
        ) : (
          <p className="flex items-start gap-2 rounded-[14px] bg-mint-100 px-3 py-2.5 text-xs leading-normal text-mint-800">
            <Icon name="edit" size={16} className="mt-0.5 shrink-0" />
            Sửa chữ, gộp hay tách câu thoải mái. Khi tạo bài, app tự khớp lại thời gian từng câu theo phụ đề gốc.
          </p>
        )}
      </div>

      {draft.lines.length > UPLOAD_MAX_SENTENCES && (
        <RangePicker
          lines={draft.lines}
          range={draft.range}
          onChange={(range) => onChange({ ...draft, range, text: linesText(draft.lines, range) })}
        />
      )}
    </>
  );
}

/** Chọn đoạn muốn luyện khi phụ đề dài hơn số câu tối đa: hai nút kéo trên cùng một thanh. */
function RangePicker({
  lines,
  range,
  onChange,
}: {
  lines: CaptionLine[];
  range: [number, number];
  onChange: (range: [number, number]) => void;
}) {
  const [from, to] = range;
  const max = lines.length;
  const pct = (i: number) => `${(i / max) * 100}%`;

  function setFrom(value: number) {
    // Kéo điểm đầu thì dời cả đoạn, giữ nguyên số câu (trừ khi chạm cuối phụ đề)
    const start = Math.min(Math.max(0, value), max - 1);
    const end = Math.min(max, start + (to - from));
    onChange([Math.min(start, end - 1), Math.max(end, start + 1)]);
  }
  function setTo(value: number) {
    const end = Math.max(Math.min(max, value), 1);
    const start = Math.max(Math.min(from, end - 1), end - UPLOAD_MAX_SENTENCES);
    onChange([start, end]);
  }

  const thumb =
    "pointer-events-none absolute inset-x-0 top-0 h-7 w-full appearance-none bg-transparent " +
    "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-lavender-600 [&::-webkit-slider-thumb]:bg-white " +
    "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-lavender-600 [&::-moz-range-thumb]:bg-white " +
    "focus-visible:outline-none focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-lavender-200";

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-bold">Quá {UPLOAD_MAX_SENTENCES} câu — chọn đoạn muốn luyện</span>
      <div className="flex flex-col gap-3 rounded-[20px] bg-surface p-3.5">
        <div className="flex items-center gap-2.5 text-sm font-bold">
          <span className="flex h-11 flex-1 items-center rounded-2xl border-2 border-line px-3.5">
            {formatDuration(lines[from].startMs)}
          </span>
          <span className="text-xs font-semibold text-ink-muted">đến</span>
          <span className="flex h-11 flex-1 items-center rounded-2xl border-2 border-line px-3.5">
            {formatDuration(lines[to - 1].endMs)}
          </span>
        </div>
        <div className="relative h-7">
          <div className="absolute inset-x-0 top-[11px] h-1.5 rounded-full bg-track" />
          <div
            className="absolute top-[11px] h-1.5 rounded-full bg-lavender-400"
            style={{ left: pct(from), right: `calc(100% - ${pct(to)})` }}
          />
          <input
            type="range"
            min={0}
            max={max}
            value={from}
            onChange={(e) => setFrom(Number(e.target.value))}
            aria-label="Bắt đầu đoạn luyện"
            aria-valuetext={formatDuration(lines[from].startMs)}
            className={thumb}
          />
          <input
            type="range"
            min={0}
            max={max}
            value={to}
            onChange={(e) => setTo(Number(e.target.value))}
            aria-label="Kết thúc đoạn luyện"
            aria-valuetext={formatDuration(lines[to - 1].endMs)}
            className={thumb}
          />
        </div>
        <span className="text-xs text-ink-muted">
          Đoạn này có {to - from} câu · tối đa {UPLOAD_MAX_SENTENCES} câu mỗi bài · đổi đoạn sẽ tải lại phụ đề gốc của
          đoạn đó
        </span>
      </div>
    </div>
  );
}

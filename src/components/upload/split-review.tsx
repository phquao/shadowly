"use client";

import clsx from "clsx";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { BottomBar, ErrorNote, Screen } from "@/components/ui/screen";
import { Waveform } from "@/components/upload/waveform";
import { useSamplePlayer } from "@/hooks/use-sample-player";
import { UPLOAD_MAX_SENTENCES } from "@/lib/config/practice";
import { formatDuration, formatTimestamp } from "@/lib/format";
import { mergeWithNext, nudgeBoundary, sentenceWarnings } from "@/lib/split/edit";
import type { SplitMethod, SplitSentence } from "@/lib/split/types";
import type { YTPlayer } from "@/lib/youtube/player";

const NUDGE_MS = 100;
const METHOD_LABEL: Record<SplitMethod | "captions", string> = {
  silence: "cắt theo khoảng lặng",
  whisper: "cắt bằng AI",
  captions: "khớp theo phụ đề",
};

interface SplitReviewProps {
  /** null với video YouTube (phát bằng ytPlayer) */
  audioUrl: string | null;
  peaks: number[];
  totalMs: number;
  method: SplitMethod | "captions";
  /** Video YouTube: trình phát thay cho file audio, và khung video thay cho sóng âm */
  ytPlayer?: YTPlayer | null;
  video?: ReactNode;
  sentences: SplitSentence[];
  onChange: (sentences: SplitSentence[]) => void;
  onBack: () => void;
  /** Chỉ có khi đang cắt theo khoảng lặng và có văn bản để AI căn lại */
  onRefineWithAi?: () => void;
  onStart: () => void;
  starting: boolean;
  error: string | null;
}

export function SplitReview(props: SplitReviewProps) {
  const { sentences, totalMs, onChange } = props;
  // Mở sẵn câu đầu tiên cần kiểm tra (nếu có)
  const [selected, setSelected] = useState(() => Math.max(0, sentences.findIndex((s) => s.needsReview)));
  const index = Math.min(selected, sentences.length - 1);
  const current = sentences[index];
  const player = useSamplePlayer(props.audioUrl, props.ytPlayer ?? null, 1, current);
  const warnings = useMemo(() => sentenceWarnings(sentences), [sentences]);
  const tooMany = sentences.length > UPLOAD_MAX_SENTENCES;

  function select(i: number) {
    player.pause();
    setSelected(i);
  }

  function playRow(i: number) {
    setSelected(i);
    player.playSegment(sentences[i]);
  }

  function nudge(edge: "start" | "end", delta: number) {
    player.pause();
    onChange(nudgeBoundary(sentences, index, edge, delta, totalMs));
  }

  function merge() {
    player.pause();
    onChange(mergeWithNext(sentences, index));
  }

  const nudgeButton = (edge: "start" | "end", delta: number, label: string) => (
    <button
      type="button"
      onClick={() => nudge(edge, delta)}
      aria-label={label}
      className="h-10 flex-1 rounded-xl bg-canvas text-[13px] font-bold hover:bg-lavender-50"
    >
      {delta < 0 ? "−" : "+"}
      {Math.abs(delta) / 1000}s
    </button>
  );

  return (
    <Screen className="gap-4">
      <header className="flex items-center gap-3">
        <IconButton icon="chevron-left" label="Quay lại" onClick={props.onBack} />
        <div className="flex flex-col gap-0.5">
          <h1 className="text-[17px] font-extrabold">Kiểm tra mốc cắt</h1>
          <span className="text-xs text-ink-muted">
            {sentences.length} câu · {formatDuration(totalMs)} · {METHOD_LABEL[props.method]}
          </span>
        </div>
      </header>

      {props.video ?? (
        <Waveform
          peaks={props.peaks}
          totalMs={totalMs}
          sentences={sentences}
          selected={index}
          playheadMs={player.playing ? current.startMs + player.currentMs : null}
          onSelect={select}
        />
      )}

      <section
        aria-label={`Câu ${index + 1} đang chọn`}
        className="flex flex-col gap-3 rounded-3xl border-2 border-lavender-600 bg-surface px-[18px] py-4"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold tracking-[0.08em] text-lavender-600">CÂU {index + 1}</span>
          <span className="text-xs font-bold text-ink-muted">
            {formatTimestamp(current.startMs)} → {formatTimestamp(current.endMs)} ·{" "}
            {((current.endMs - current.startMs) / 1000).toFixed(1)}s
          </span>
        </div>
        <p className="text-base leading-normal font-bold">{current.text}</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-ink-muted">Bắt đầu</span>
            <div className="flex gap-1">
              {nudgeButton("start", -NUDGE_MS, "Lùi điểm bắt đầu 0,1 giây")}
              {nudgeButton("start", NUDGE_MS, "Tiến điểm bắt đầu 0,1 giây")}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-ink-muted">Kết thúc</span>
            <div className="flex gap-1">
              {nudgeButton("end", -NUDGE_MS, "Lùi điểm kết thúc 0,1 giây")}
              {nudgeButton("end", NUDGE_MS, "Tiến điểm kết thúc 0,1 giây")}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button tone="lavender" variant="soft" className="flex-1 !bg-lavender-200 !font-extrabold" onClick={player.toggle}>
            <Icon name={player.playing ? "pause" : "play"} size={14} strokeWidth={2.6} />
            {player.playing ? "Tạm dừng" : "Nghe câu này"}
          </Button>
          <Button
            variant="soft"
            className="!bg-canvas !text-[13px]"
            onClick={merge}
            disabled={index === sentences.length - 1}
          >
            Gộp với câu sau
          </Button>
        </div>
      </section>

      <ol className="flex flex-col gap-1.5">
        {sentences.map((s, i) => {
          const isSelected = i === index;
          const warning = warnings[i];
          return (
            <li key={`${i}-${s.startMs}`}>
              <div
                className={clsx(
                  "flex items-center gap-2.5 rounded-2xl py-1 pr-1.5 pl-3",
                  isSelected ? "bg-lavender-100" : warning ? "bg-butter-50" : "bg-surface",
                )}
              >
                <button
                  type="button"
                  onClick={() => select(i)}
                  aria-current={isSelected ? "true" : undefined}
                  className="flex min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left"
                >
                  <span
                    className={clsx(
                      "flex size-[26px] shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                      isSelected
                        ? "bg-lavender-600 text-white"
                        : warning
                          ? "bg-butter-100 text-butter-800"
                          : "bg-lavender-50 text-ink-muted",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[13px] font-bold">{s.text}</span>
                    <span className={clsx("text-[11px] font-semibold", warning ? "text-butter-800" : "text-ink-muted")}>
                      {formatTimestamp(s.startMs)} → {formatTimestamp(s.endMs)}
                      {warning && ` · ${warning}`}
                    </span>
                  </span>
                </button>
                <IconButton
                  icon={player.playing && isSelected ? "pause" : "play"}
                  label={`Nghe câu ${i + 1}`}
                  size="sm"
                  shape="circle"
                  surface="canvas"
                  iconStrokeWidth={2.8}
                  onClick={() => (player.playing && isSelected ? player.pause() : playRow(i))}
                />
              </div>
            </li>
          );
        })}
      </ol>

      {tooMany && (
        <p className="rounded-2xl bg-butter-50 px-4 py-3 text-sm font-semibold text-butter-800">
          Có {sentences.length} câu, app chỉ luyện {UPLOAD_MAX_SENTENCES} câu đầu. Gộp bớt các câu ngắn nếu muốn luyện hết.
        </p>
      )}
      {props.error && <ErrorNote>{props.error}</ErrorNote>}

      <BottomBar>
        <div className="flex flex-col gap-2">
          {props.onRefineWithAi && (
            <Button variant="soft" tone="sky" className="!font-extrabold" onClick={props.onRefineWithAi}>
              <Icon name="sparkle" size={16} />
              Cắt chính xác hơn bằng AI
            </Button>
          )}
          <Button size="lg" block onClick={props.onStart} disabled={props.starting}>
            Bắt đầu luyện
            <Icon name="arrow-right" size={18} strokeWidth={2.4} />
          </Button>
        </div>
      </BottomBar>
    </Screen>
  );
}

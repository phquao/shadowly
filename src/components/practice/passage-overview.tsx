"use client";

import clsx from "clsx";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { OVERVIEW_COLLAPSE_AFTER } from "@/lib/config/practice";
import { scoreTone } from "@/lib/scoring/score";
import type { Sentence, SentenceProgress } from "@/lib/types";

interface PassageOverviewProps {
  sentences: Sentence[];
  progress: Record<string, SentenceProgress>;
  currentIndex: number;
  onSelect: (index: number) => void;
}

const SCORE_BADGE = {
  good: "bg-mint-100 text-mint-800",
  mid: "bg-butter-100 text-butter-800",
  bad: "bg-peach-100 text-peach-800",
};

const HEIGHT_KEY = "shadowly:overviewHeight";
const MIN_HEIGHT = 96;
const DEFAULT_HEIGHT = 120;

const heightListeners = new Set<() => void>();
function subscribeHeight(listener: () => void) {
  heightListeners.add(listener);
  return () => heightListeners.delete(listener);
}
function storeHeight(value: number) {
  try {
    localStorage.setItem(HEIGHT_KEY, String(value));
  } catch {
    // Trình duyệt chặn lưu trữ: chiều cao chỉ giữ trong phiên này.
    memoryHeight = value;
  }
  heightListeners.forEach((listener) => listener());
}
let memoryHeight = DEFAULT_HEIGHT;

function savedHeight() {
  try {
    const value = Number(localStorage.getItem(HEIGHT_KEY));
    return value >= MIN_HEIGHT ? value : memoryHeight;
  } catch {
    return memoryHeight;
  }
}

/** Toàn bộ đoạn văn dạng liền mạch, cuộn bên trong; kéo tay nắm ở đáy để đổi chiều cao (nhớ lại lần sau). */
export function PassageOverview({ sentences, progress, currentIndex, onSelect }: PassageOverviewProps) {
  const [open, setOpen] = useState(sentences.length <= OVERVIEW_COLLAPSE_AFTER);
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLSpanElement>(null);
  const height = useSyncExternalStore(subscribeHeight, savedHeight, () => DEFAULT_HEIGHT);
  const drag = useRef<{ startY: number; startHeight: number } | null>(null);

  /** Cao nhất = vừa đủ hiện hết đoạn văn, không quá 70% màn hình. */
  const maxHeight = () => {
    const content = scrollRef.current?.scrollHeight ?? DEFAULT_HEIGHT;
    return Math.max(MIN_HEIGHT, Math.min(content, Math.round(window.innerHeight * 0.7)));
  };
  const resize = (next: number) => {
    storeHeight(Math.round(Math.max(MIN_HEIGHT, Math.min(next, maxHeight()))));
  };
  const onGripDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = { startY: event.clientY, startHeight: height };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onGripMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current) resize(drag.current.startHeight + event.clientY - drag.current.startY);
  };
  const onGripUp = () => {
    drag.current = null;
  };
  const onGripKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowDown: 24, ArrowUp: -24 }[event.key];
    if (step !== undefined) resize(height + step);
    else if (event.key === "Home") resize(MIN_HEIGHT);
    else if (event.key === "End") resize(maxHeight());
    else return;
    event.preventDefault();
  };

  // Tự cuộn để câu đang luyện luôn nằm trong vùng nhìn thấy.
  useEffect(() => {
    const container = scrollRef.current;
    const current = currentRef.current;
    if (!open || !container || !current) return;
    const top = current.offsetTop - container.offsetTop - 8;
    container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [currentIndex, open]);

  const select = (index: number) => (event?: KeyboardEvent) => {
    if (event && event.key !== "Enter" && event.key !== " ") return;
    event?.preventDefault();
    onSelect(index);
  };

  return (
    <Card padding="sm" className="flex flex-col gap-3" aria-labelledby="overview-title">
      <CardHeader
        id="overview-title"
        title="Toàn bộ đoạn văn"
        action={
          <button
            type="button"
            aria-expanded={open}
            aria-controls="overview-body"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-canvas px-2.5 text-xs font-bold hover:bg-lavender-50"
          >
            {open ? "Thu gọn" : `Câu ${currentIndex + 1}/${sentences.length} · Xem toàn bộ`}
            <Icon name={open ? "chevron-up" : "chevron-down"} size={14} strokeWidth={2.2} />
          </button>
        }
      />

      {open && (
        <>
          <div
            id="overview-body"
            ref={scrollRef}
            tabIndex={0}
            aria-label="Toàn bộ đoạn văn, cuộn để xem thêm"
            style={{ height }}
            className="overflow-y-auto rounded-xl pr-1.5"
          >
            <p className="text-[15px] leading-[1.9]">
              {sentences.map((sentence, index) => {
                const best = progress[sentence.id]?.best;
                const isCurrent = index === currentIndex;
                return (
                  <span key={sentence.id}>
                    <span
                      ref={isCurrent ? currentRef : undefined}
                      role="button"
                      tabIndex={0}
                      aria-current={isCurrent ? "step" : undefined}
                      aria-label={`Câu ${index + 1}${best ? `, ${best.scores.pronunciation} điểm` : ""}: ${sentence.text}`}
                      onClick={() => select(index)()}
                      onKeyDown={select(index)}
                      className={clsx(
                        "cursor-pointer rounded-md [box-decoration-break:clone] outline-offset-2 focus-visible:outline-2 focus-visible:outline-lavender-600",
                        isCurrent && "bg-lavender-100 px-1 py-0.5 font-bold text-ink",
                        !isCurrent && best && "text-ink underline decoration-mint-300 decoration-[3px] underline-offset-[5px]",
                        !isCurrent && !best && "text-ink-faint hover:text-ink-soft",
                      )}
                    >
                      {sentence.text}
                    </span>
                    {best && !isCurrent && (
                      <span
                        aria-hidden="true"
                        className={clsx(
                          "ml-1 rounded-md px-1.5 py-px text-[11px] font-extrabold",
                          SCORE_BADGE[scoreTone(best.scores.pronunciation)],
                        )}
                      >
                        {best.scores.pronunciation}
                      </span>
                    )}{" "}
                  </span>
                );
              })}
            </p>
          </div>

          <div
            role="separator"
            aria-orientation="horizontal"
            aria-controls="overview-body"
            aria-label="Kéo để đổi chiều cao đoạn văn"
            aria-valuemin={MIN_HEIGHT}
            aria-valuenow={height}
            tabIndex={0}
            onPointerDown={onGripDown}
            onPointerMove={onGripMove}
            onPointerUp={onGripUp}
            onPointerCancel={onGripUp}
            onKeyDown={onGripKey}
            onDoubleClick={() => resize(height >= maxHeight() ? DEFAULT_HEIGHT : maxHeight())}
            title="Kéo để kéo dài / thu ngắn · bấm đúp để mở hết"
            className="group -my-1.5 flex h-6 cursor-ns-resize touch-none items-center justify-center rounded-lg outline-offset-2 focus-visible:outline-2 focus-visible:outline-lavender-600"
          >
            <span className="h-1.5 w-10 rounded-full bg-track transition-colors group-hover:bg-lavender-200 group-active:bg-lavender-300" />
          </div>

          <div className="flex flex-wrap gap-3.5 text-xs text-ink-soft" aria-hidden="true">
            <span className="flex items-center gap-1.5">
              <span className="h-[3px] w-3.5 rounded-sm bg-mint-300" />
              Đã luyện
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-3.5 rounded-[3px] bg-lavender-200" />
              Đang luyện
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-3.5 rounded-[3px] bg-track" />
              Chưa luyện
            </span>
          </div>
        </>
      )}
    </Card>
  );
}

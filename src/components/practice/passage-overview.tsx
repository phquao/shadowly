"use client";

import clsx from "clsx";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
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

/** Toàn bộ đoạn văn dạng liền mạch, chiều cao cố định và cuộn bên trong. */
export function PassageOverview({ sentences, progress, currentIndex, onSelect }: PassageOverviewProps) {
  const [open, setOpen] = useState(sentences.length <= OVERVIEW_COLLAPSE_AFTER);
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLSpanElement>(null);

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
            className="h-[120px] overflow-y-auto rounded-xl pr-1.5"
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

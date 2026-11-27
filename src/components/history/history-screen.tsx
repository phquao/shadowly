"use client";

import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { Screen } from "@/components/ui/screen";
import { Spinner } from "@/components/ui/spinner";
import { getAccent } from "@/lib/config/accents";
import { practiceRepository } from "@/lib/repositories/practice-repository";
import { RETRY_THRESHOLD } from "@/lib/config/practice";
import { scoreTone } from "@/lib/scoring/score";
import { summarizeSession } from "@/lib/scoring/summary";
import type { PracticeSession } from "@/lib/types";
import { usePracticeStore } from "@/store/practice-store";

const SCORE_BADGE = {
  good: "bg-mint-100 text-mint-800",
  mid: "bg-butter-100 text-butter-800",
  bad: "bg-peach-100 text-peach-800",
};

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });

export function HistoryScreen() {
  const router = useRouter();
  const openSession = usePracticeStore((s) => s.openSession);
  const [sessions, setSessions] = useState<PracticeSession[] | null>(null);

  useEffect(() => {
    practiceRepository.list().then(setSessions);
  }, []);

  async function open(session: PracticeSession) {
    await openSession(session.id);
    router.push(session.completedAt ? "/summary" : "/practice");
  }

  return (
    <Screen className="gap-4">
      <header className="flex items-center gap-3">
        <IconButton icon="chevron-left" label="Về trang chủ" onClick={() => router.push("/")} />
        <h1 className="text-lg font-extrabold">Lịch sử luyện tập</h1>
      </header>

      {sessions === null && <Spinner className="mx-auto mt-10 text-lavender-600" />}

      {sessions?.length === 0 && (
        <Card padding="lg" className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-ink-soft">Bạn chưa có bài luyện nào.</p>
          <Link href="/" className={buttonClasses()}>
            Tạo bài luyện đầu tiên
          </Link>
        </Card>
      )}

      <ul className="flex flex-col gap-2.5">
        {sessions?.map((session) => {
          const summary = summarizeSession(session, RETRY_THRESHOLD);
          return (
            <li key={session.id}>
              <button
                type="button"
                onClick={() => open(session)}
                className="flex w-full items-center gap-3 rounded-3xl bg-surface px-4 py-3.5 text-left hover:bg-lavender-50"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="line-clamp-2 text-sm font-bold" lang="en">
                    {session.sentences[0]?.text}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {dateFormat.format(new Date(session.createdAt))} · {getAccent(session.accent).label} · {summary.attempted}/
                    {summary.total} câu
                  </span>
                </div>
                {summary.attempted > 0 ? (
                  <span className={clsx("rounded-xl px-2.5 py-1.5 text-sm font-extrabold", SCORE_BADGE[scoreTone(summary.overall)])}>
                    {summary.overall}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-ink-muted">Chưa luyện</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}

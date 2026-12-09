"use client";

import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Screen } from "@/components/ui/screen";
import { Spinner } from "@/components/ui/spinner";
import { useIpa, useWordAudio, WORD_SPEEDS } from "@/hooks/use-word-audio";
import { tokenize } from "@/lib/text/sentences";
import {
  normalizeWord,
  useSavedWords,
  type SavedWord,
} from "@/store/saved-words-store";

type Sort = "newest" | "az";

const SORTS: { id: Sort; label: string }[] = [
  { id: "newest", label: "Mới nhất" },
  { id: "az", label: "A–Z" },
];

/** "Từ đã lưu": ôn lại từ vựng bằng cách nghe từ (thường/chậm) và nghe câu gốc. */
export function SavedWordsScreen() {
  const router = useRouter();
  const { words, remove } = useSavedWords();
  const [sort, setSort] = useState<Sort>("newest");
  const { play, failedWord } = useWordAudio("");

  const sorted = useMemo(
    () =>
      words && sort === "az"
        ? [...words].sort((a, b) => a.word.localeCompare(b.word))
        : words,
    [words, sort],
  );

  return (
    <Screen className="gap-4">
      <header className="flex items-center gap-3">
        <IconButton
          icon="chevron-left"
          label="Về trang chủ"
          onClick={() => router.push("/")}
        />
        <h1 className="text-lg font-extrabold">
          Từ đã lưu
          {words && words.length > 0 && (
            <span className="text-ink-muted"> · {words.length}</span>
          )}
        </h1>
      </header>

      {sorted === null && (
        <Spinner className="mx-auto mt-10 text-lavender-600" />
      )}

      {sorted?.length === 0 && (
        <Card
          padding="lg"
          className="flex flex-col items-center gap-3 text-center"
        >
          <span className="flex size-12 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-800">
            <Icon name="bookmark" size={22} />
          </span>
          <p className="text-sm text-ink-soft">
            Khi luyện, bấm vào một từ rồi bấm nút đánh dấu để lưu. Ở tổng kết có
            nút lưu các từ đọc sai.
          </p>
          <Link href="/" className={buttonClasses()}>
            Bắt đầu luyện
          </Link>
        </Card>
      )}

      {sorted && sorted.length > 0 && (
        <>
          <div className="flex gap-2" role="group" aria-label="Sắp xếp">
            {SORTS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={sort === option.id}
                onClick={() => setSort(option.id)}
                className={clsx(
                  "h-9 rounded-full px-3.5 text-[13px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600",
                  sort === option.id
                    ? "bg-lavender-600 text-white"
                    : "bg-surface text-ink hover:bg-lavender-50",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <ul className="flex flex-col gap-2">
            {sorted.map((item) => (
              <SavedWordRow
                key={item.word}
                item={item}
                failed={
                  failedWord === item.word || failedWord === item.sentence
                }
                onPlay={(text, rate) => play(text, rate, item.voiceId)}
                onRemove={() => remove(item.word)}
              />
            ))}
          </ul>
          <p className="text-center text-xs text-ink-muted">
            Từ đã lưu nằm trên trình duyệt này.
          </p>
        </>
      )}
    </Screen>
  );
}

interface SavedWordRowProps {
  item: SavedWord;
  failed: boolean;
  onPlay: (text: string, rate?: number) => void;
  onRemove: () => void;
}

function SavedWordRow({ item, failed, onPlay, onRemove }: SavedWordRowProps) {
  const ipa = useIpa(item.word);

  return (
    <li className="flex flex-col gap-1.5 rounded-3xl bg-surface px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[15px] font-extrabold" lang="en">
          {item.word}
          {ipa && (
            <span className="ml-2 text-[13px] font-semibold text-ink-soft">
              /{ipa}/
            </span>
          )}
        </span>
        <div className="flex shrink-0 gap-1">
          {WORD_SPEEDS.map((speed) => (
            <button
              key={speed.rate}
              type="button"
              onClick={() => onPlay(item.word, speed.rate)}
              aria-label={`${speed.label} từ ${item.word}`}
              title={speed.label}
              className="flex size-10 items-center justify-center rounded-xl bg-lavender-100 text-lavender-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600"
            >
              <Icon name={speed.icon} size={18} strokeWidth={2.2} />
            </button>
          ))}
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Xoá từ ${item.word}`}
            title="Xoá khỏi danh sách"
            className="flex size-10 items-center justify-center rounded-xl text-ink-muted hover:bg-peach-50 hover:text-peach-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600"
          >
            <Icon name="trash" size={18} />
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onPlay(item.sentence)}
        aria-label={`Nghe câu: ${item.sentence}`}
        title="Nghe cả câu"
        className="flex items-start gap-1.5 rounded-lg text-left text-[13px] leading-snug text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-lavender-600"
        lang="en"
      >
        <Icon
          name="speaker"
          size={14}
          className="mt-0.5 shrink-0 text-lavender-600"
        />
        <span>
          {tokenize(item.sentence).map((token, i) =>
            token.isWord && normalizeWord(token.text) === item.word ? (
              <span
                key={i}
                className="font-bold text-lavender-800 underline underline-offset-2"
              >
                {token.text}
              </span>
            ) : (
              <span key={i}>{token.text}</span>
            ),
          )}
        </span>
      </button>
      {failed && (
        <span className="text-xs font-semibold text-peach-900">
          Chưa phát được. Bấm lại để thử nhé.
        </span>
      )}
    </li>
  );
}

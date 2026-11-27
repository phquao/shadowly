import clsx from "clsx";
import type { ReactNode } from "react";

/** Khung một màn hình: mobile-first, tối đa 480px và căn giữa trên desktop. */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main className={clsx("mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-5 px-5 pt-6 pb-8", className)}>
      {children}
    </main>
  );
}

/** Thanh cố định ở đáy màn hình cho các nút chính. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-5 mt-auto bg-gradient-to-t from-canvas from-70% to-transparent px-5 pt-6 pb-[max(16px,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-2xl bg-peach-50 px-4 py-3 text-sm font-semibold text-peach-900">
      {children}
    </p>
  );
}

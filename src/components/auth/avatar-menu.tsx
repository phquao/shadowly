"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface AvatarMenuProps {
  /** Avatar, làm nút mở menu */
  trigger: ReactNode;
  label: string;
  children: ReactNode;
}

/** Menu thả xuống từ avatar. Dùng <details> nên vẫn mở được khi JS chưa tải; JS chỉ lo đóng khi bấm ra ngoài hoặc nhấn Esc. */
export function AvatarMenu({ trigger, label, children }: AvatarMenuProps) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = () => ref.current?.removeAttribute("open");
    const onPointer = (event: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary
        aria-label={label}
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-lavender-600 [&::-webkit-details-marker]:hidden"
      >
        {trigger}
      </summary>
      <div className="absolute top-full right-0 z-20 mt-2 flex w-60 flex-col gap-2 rounded-2xl border border-line bg-surface p-3 shadow-[0_8px_24px_rgba(43,42,61,0.12)]">
        {children}
      </div>
    </details>
  );
}

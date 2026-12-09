"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Icon } from "@/components/ui/icon";

/** Ô mật khẩu có nút hiện/ẩn chữ. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        required
        className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-surface pr-12 pl-4 text-[15px] text-ink outline-none placeholder:text-ink-faint focus:border-lavender-400"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        aria-pressed={visible}
        className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-xl text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-lavender-600"
      >
        <Icon name={visible ? "eye-off" : "eye"} size={18} />
      </button>
    </div>
  );
}

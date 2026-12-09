"use client";

import { Icon } from "@/components/ui/icon";
import { flush, useSyncStore } from "@/lib/sync/engine";

/** Báo nhẹ khi thay đổi chưa gửi lên tài khoản được (mất mạng, máy chủ lỗi, hết phiên đăng nhập). */
export function SyncBanner() {
  const { state, pending } = useSyncStore();
  if (state === "signedOut") {
    return (
      <div className="flex items-start gap-2.5 rounded-[14px] bg-peach-50 px-3.5 py-2.5" role="status">
        <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-peach-900" />
        <p className="flex-1 text-[13px] text-peach-800">
          Phiên đăng nhập đã hết, dữ liệu mới chỉ đang lưu trên máy này.{" "}
          <a href="/login" className="font-bold underline underline-offset-2">
            Đăng nhập lại
          </a>
        </p>
      </div>
    );
  }
  if ((state !== "offline" && state !== "error") || pending === 0) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-[14px] bg-peach-50 px-3.5 py-2.5" role="status">
      <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-peach-900" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-bold text-peach-800">Chưa lưu được lên tài khoản</span>
        <span className="text-xs text-peach-800">Điểm vẫn giữ trên máy này, app tự thử lại khi có mạng.</span>
      </div>
      <button
        type="button"
        onClick={() => void flush()}
        className="h-8 shrink-0 rounded-lg px-2 text-xs font-bold text-peach-900 hover:bg-peach-100 focus-visible:outline-2 focus-visible:outline-lavender-600"
      >
        Thử lại
      </button>
    </div>
  );
}

/** Một dòng trạng thái trong menu avatar */
export function SyncStatusLine() {
  const { state, pending } = useSyncStore();
  const text =
    state === "syncing"
      ? "Đang lưu lên tài khoản…"
      : state === "offline" || state === "error"
        ? `Chưa lưu lên tài khoản (${pending} thay đổi)`
        : state === "signedOut"
          ? "Cần đăng nhập lại để lưu"
          : pending > 0
            ? "Đang chờ lưu lên tài khoản"
            : "Đã lưu lên tài khoản";
  const ok = state === "idle" && pending === 0;
  return <span className={ok ? "text-xs text-mint-800" : "text-xs text-peach-900"}>{text}</span>;
}

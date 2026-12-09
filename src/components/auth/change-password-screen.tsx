"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { ErrorNote, Screen } from "@/components/ui/screen";

const MIN_LENGTH = 10;

export function ChangePasswordScreen() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const current = String(form.get("current") ?? "");
    const next = String(form.get("next") ?? "");
    const again = String(form.get("again") ?? "");
    if (next.length < MIN_LENGTH) return setError(`Mật khẩu mới cần ít nhất ${MIN_LENGTH} ký tự.`);
    if (next !== again) return setError("Hai lần nhập mật khẩu mới không khớp.");
    setError(null);
    setSaving(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current, next }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(body?.error ?? "Không đổi được mật khẩu.");
      setDone(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không đổi được mật khẩu.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen className="gap-4">
      <header className="flex items-center gap-3">
        <IconButton icon="chevron-left" label="Về trang chủ" onClick={() => router.push("/")} />
        <h1 className="text-lg font-extrabold">Đổi mật khẩu</h1>
      </header>
      <Card className="flex flex-col gap-3">
        {done ? (
          <>
            <p className="text-sm">Đã đổi mật khẩu. Các máy khác đang đăng nhập sẽ phải đăng nhập lại.</p>
            <Button onClick={() => router.push("/")}>Về trang chủ</Button>
          </>
        ) : (
          <form className="flex flex-col gap-3" onSubmit={submit} noValidate>
            {error && <ErrorNote>{error}</ErrorNote>}
            <Field id="current" label="Mật khẩu hiện tại" autoComplete="current-password" />
            <Field id="next" label={`Mật khẩu mới (ít nhất ${MIN_LENGTH} ký tự)`} autoComplete="new-password" />
            <Field id="again" label="Nhập lại mật khẩu mới" autoComplete="new-password" />
            <Button type="submit" size="lg" block disabled={saving}>
              {saving ? "Đang lưu…" : "Lưu mật khẩu"}
            </Button>
            <p className="text-xs text-ink-muted">Đổi xong, các máy khác đang đăng nhập sẽ bị đăng xuất.</p>
          </form>
        )}
      </Card>
    </Screen>
  );
}

function Field({ id, label, autoComplete }: { id: string; label: string; autoComplete: string }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-bold">
        {label}
      </label>
      <PasswordInput id={id} name={id} autoComplete={autoComplete} />
    </div>
  );
}

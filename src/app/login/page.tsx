import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthError } from "next-auth";
import { type InputHTMLAttributes, Suspense } from "react";
import { auth, signIn } from "@/auth";
import { PasswordInput } from "@/components/auth/password-input";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ErrorNote, Screen } from "@/components/ui/screen";

export const metadata: Metadata = { title: "Đăng nhập · Shadowly" };

// Mã lỗi Auth.js gắn vào ?error= khi đăng nhập không thành công
const ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: "Sai tên đăng nhập hoặc mật khẩu.",
  locked: "Nhập sai quá 5 lần. Tài khoản tạm khoá 15 phút, thử lại sau nhé.",
  Configuration: "Máy chủ cấu hình đăng nhập chưa đúng, hoặc không kết nối được database. Thử lại sau nhé.",
};

/** Chỉ cho quay lại đường dẫn nội bộ, tránh bị lợi dụng để chuyển hướng ra trang ngoài. */
function safeCallbackUrl(value: string | string[] | undefined): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Screen className="justify-center">
      <div className="flex flex-col items-center gap-6 text-center">
        <Logo />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[26px] leading-tight font-extrabold">Chào mừng bạn!</h1>
          <p className="text-sm text-ink-soft">Đăng nhập để luyện shadowing và chấm điểm phát âm.</p>
        </div>
      </div>

      <Suspense fallback={<LoginFormFallback />}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </Screen>
  );
}

async function LoginForm({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  // Server action bên dưới giữ `redirectTo` nên Next mã hoá nó bằng khoá ngẫu nhiên: chỉ render lúc request.
  await connection();
  const params = await searchParams;
  const redirectTo = safeCallbackUrl(params.callbackUrl);
  if (await auth()) redirect(redirectTo);

  // Lỗi riêng (vd. tạm khoá) nằm ở ?code=, lỗi chung ở ?error=
  const errorCode =
    typeof params.code === "string" && params.code in ERROR_MESSAGES
      ? params.code
      : typeof params.error === "string"
        ? params.error
        : null;
  const error = errorCode ? (ERROR_MESSAGES[errorCode] ?? "Đăng nhập không thành công. Thử lại nhé.") : null;

  async function signInWithPassword(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", {
        username: formData.get("username"),
        password: formData.get("password"),
        redirectTo,
      });
    } catch (signInError) {
      // Đăng nhập thành công cũng "throw" một redirect của Next, phải để nó đi tiếp
      if (!(signInError instanceof AuthError)) throw signInError;
      const query = new URLSearchParams({ error: signInError.type });
      const code = (signInError as { code?: unknown }).code;
      if (typeof code === "string" && code !== "credentials") query.set("code", code);
      if (redirectTo !== "/") query.set("callbackUrl", redirectTo);
      redirect(`/login?${query}`);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <ErrorNote>{error}</ErrorNote>}
      <form className="flex flex-col gap-3" action={signInWithPassword}>
        <TextField name="username" label="Tên đăng nhập" autoComplete="username" autoCapitalize="none" spellCheck={false} />
        <div className="flex flex-col gap-2">
          <label htmlFor="password" className="text-[13px] font-bold">
            Mật khẩu
          </label>
          <PasswordInput id="password" name="password" autoComplete="current-password" />
        </div>
        <Button type="submit" size="lg" block>
          Đăng nhập
        </Button>
      </form>
    </div>
  );
}

function LoginFormFallback() {
  return <div aria-hidden="true" className="h-[220px] rounded-[20px] bg-surface" />;
}

function TextField({ label, name, ...props }: { label: string; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={name} className="text-[13px] font-bold">
        {label}
      </label>
      <input
        id={name}
        name={name}
        required
        className="h-12 rounded-2xl border-[1.5px] border-line bg-surface px-4 text-[15px] text-ink outline-none placeholder:text-ink-faint focus:border-lavender-400"
        {...props}
      />
    </div>
  );
}

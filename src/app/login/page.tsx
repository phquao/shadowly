import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthError } from "next-auth";
import { type InputHTMLAttributes, Suspense } from "react";
import { auth, isGoogleLoginEnabled, isPasswordLoginEnabled, signIn } from "@/auth";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ErrorNote, Screen } from "@/components/ui/screen";

export const metadata: Metadata = { title: "Đăng nhập · Shadowly" };

// Mã lỗi Auth.js gắn vào ?error= khi đăng nhập không thành công
const ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: "Sai tên đăng nhập hoặc mật khẩu.",
  AccessDenied: "Tài khoản Google này không được phép đăng nhập.",
  Configuration: "Máy chủ cấu hình đăng nhập chưa đúng. Kiểm tra lại các biến AUTH_* trong .env.local.",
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

  const errorCode = typeof params.error === "string" ? params.error : null;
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
      if (redirectTo !== "/") query.set("callbackUrl", redirectTo);
      redirect(`/login?${query}`);
    }
  }

  if (!isPasswordLoginEnabled && !isGoogleLoginEnabled) {
    return <ErrorNote>Máy chủ chưa bật cách đăng nhập nào. Khai AUTH_USERNAME/AUTH_PASSWORD trong .env.local.</ErrorNote>;
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <ErrorNote>{error}</ErrorNote>}

      {isPasswordLoginEnabled && (
        <form className="flex flex-col gap-3" action={signInWithPassword}>
          <TextField name="username" label="Tên đăng nhập" autoComplete="username" />
          <TextField name="password" label="Mật khẩu" type="password" autoComplete="current-password" />
          <Button type="submit" size="lg" block>
            Đăng nhập
          </Button>
        </form>
      )}

      {isPasswordLoginEnabled && isGoogleLoginEnabled && (
        <div className="flex items-center gap-3 text-xs font-semibold text-ink-muted">
          <span className="h-px flex-1 bg-line" />
          hoặc
          <span className="h-px flex-1 bg-line" />
        </div>
      )}

      {isGoogleLoginEnabled && (
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo });
          }}
        >
          <GoogleButton />
        </form>
      )}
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

function GoogleButton() {
  return (
    <Button type="submit" variant="outline" size="lg" block className="bg-white">
      <GoogleMark />
      Đăng nhập bằng Google
    </Button>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width={20} height={20} aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

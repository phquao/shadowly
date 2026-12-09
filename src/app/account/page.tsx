import type { Metadata } from "next";
import { ChangePasswordScreen } from "@/components/auth/change-password-screen";

export const metadata: Metadata = { title: "Đổi mật khẩu · Shadowly" };

export default function AccountPage() {
  return <ChangePasswordScreen />;
}

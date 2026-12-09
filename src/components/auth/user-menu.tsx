import Link from "next/link";
import { auth, signOut } from "@/auth";
import { AvatarMenu } from "@/components/auth/avatar-menu";
import { SyncStatusLine } from "@/components/sync/sync-banner";
import { Icon } from "@/components/ui/icon";

const ITEM =
  "flex h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-bold text-ink hover:bg-lavender-50 focus-visible:outline-2 focus-visible:outline-lavender-600";

/**
 * Avatar của người dùng; bấm vào mở menu: tên, trạng thái lưu lên tài khoản, Từ đã lưu,
 * Đổi mật khẩu, Đăng xuất. Đọc session lúc request nên phải đặt trong <Suspense>.
 */
export async function UserMenu() {
  const session = await auth();
  const user = session?.user;
  if (!user) return null;

  const avatar = (
    <span className="flex size-9 items-center justify-center rounded-full bg-lavender-200 text-sm font-extrabold text-lavender-800">
      {(user.name ?? "?").charAt(0).toUpperCase()}
    </span>
  );

  return (
    <AvatarMenu trigger={avatar} label="Tài khoản">
      <div className="flex min-w-0 flex-col px-1">
        {user.name && <span className="truncate text-sm font-extrabold">{user.name}</span>}
        <SyncStatusLine />
      </div>
      <Link href="/words" className={ITEM}>
        <Icon name="bookmark" size={18} />
        Từ đã lưu
      </Link>
      <Link href="/account" className={ITEM}>
        <Icon name="lock" size={18} />
        Đổi mật khẩu
      </Link>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button type="submit" className={ITEM}>
          <Icon name="logout" size={18} />
          Đăng xuất
        </button>
      </form>
    </AvatarMenu>
  );
}

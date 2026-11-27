import Image from "next/image";
import { auth, signOut } from "@/auth";
import { Icon } from "@/components/ui/icon";

/** Avatar Google kèm nút đăng xuất. Đọc session lúc request nên phải đặt trong <Suspense>. */
export async function UserMenu() {
  const session = await auth();
  const user = session?.user;
  if (!user) return null;

  return (
    <form
      className="flex items-center gap-2"
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
    >
      {user.image ? (
        <Image
          src={user.image}
          alt={user.name ?? "Ảnh đại diện"}
          title={user.email ?? undefined}
          width={36}
          height={36}
          className="size-9 rounded-full"
        />
      ) : (
        <span
          title={user.email ?? undefined}
          className="flex size-9 items-center justify-center rounded-full bg-lavender-200 text-sm font-extrabold text-lavender-800"
        >
          {(user.name ?? user.email ?? "?").charAt(0).toUpperCase()}
        </span>
      )}
      <button
        type="submit"
        aria-label="Đăng xuất"
        title="Đăng xuất"
        className="flex size-11 items-center justify-center rounded-[14px] bg-surface hover:bg-lavender-50"
      >
        <Icon name="logout" />
      </button>
    </form>
  );
}

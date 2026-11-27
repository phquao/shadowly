import { Suspense } from "react";
import { UserMenu } from "@/components/auth/user-menu";
import { HomeScreen } from "@/components/home/home-screen";

export default function HomePage() {
  // HomeScreen đọc query (?passage=) bằng useSearchParams nên cần Suspense.
  return (
    <Suspense>
      <HomeScreen
        userMenu={
          <Suspense fallback={<div className="size-9 rounded-full bg-surface" />}>
            <UserMenu />
          </Suspense>
        }
      />
    </Suspense>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { Logo } from "./Logo";

export function AppHeader({ userName, children }: { userName: string; children?: React.ReactNode }) {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[100rem] items-center gap-4 px-4 sm:px-6">
        <Logo href="/boards" />
        <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 text-sm text-slate-600 sm:flex">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
              {userName.slice(0, 1).toUpperCase()}
            </span>
            <span data-testid="current-user">{userName}</span>
          </span>
          <button onClick={logout} className="btn-ghost">
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}

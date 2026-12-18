import { Suspense } from "react";
import { AccountMenu, AccountMenuSkeleton } from "@/components/app-shell/account-menu";
import { Logo } from "@/components/app-shell/logo";
import { MobileHeader } from "@/components/app-shell/mobile-header";
import { SidebarNav, SidebarNavSkeleton } from "@/components/app-shell/sidebar-nav";
import { ThemeToggle } from "@/components/app-shell/theme-toggle";

/**
 * App shell: fixed sidebar on desktop, drawer on mobile. proxy.ts keeps signed-out visitors off private
 * routes (all but the demo), and each private page re-checks with requireUser().
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const account = (
    <Suspense fallback={<AccountMenuSkeleton />}>
      <AccountMenu />
    </Suspense>
  );
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-sidebar lg:flex">
        <div className="flex h-14 items-center justify-between pl-5 pr-2">
          <Logo href="/app" />
          <ThemeToggle align="start" />
        </div>
        <Suspense fallback={<SidebarNavSkeleton />}>
          <SidebarNav />
        </Suspense>
        <div className="border-t p-3">{account}</div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader account={account} />
        {children}
      </div>
    </div>
  );
}

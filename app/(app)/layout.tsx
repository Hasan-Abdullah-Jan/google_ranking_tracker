import { Suspense } from "react";
import { Logo } from "@/components/app-shell/logo";
import { MobileHeader } from "@/components/app-shell/mobile-header";
import { SidebarNav, SidebarNavSkeleton } from "@/components/app-shell/sidebar-nav";
import { ThemeToggle } from "@/components/app-shell/theme-toggle";

/** Signed-in shell: fixed sidebar on desktop, drawer on mobile. Auth protection arrives in Prompt 2. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-sidebar lg:flex">
        <div className="flex h-14 items-center justify-between pl-5 pr-2">
          <Logo href="/sites/demo/overview" />
          <ThemeToggle align="start" />
        </div>
        <Suspense fallback={<SidebarNavSkeleton />}>
          <SidebarNav />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        {children}
      </div>
    </div>
  );
}

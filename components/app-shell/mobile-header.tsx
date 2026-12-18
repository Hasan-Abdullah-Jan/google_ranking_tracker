"use client";

import * as React from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "./logo";
import { SidebarNav, SidebarNavSkeleton } from "./sidebar-nav";
import { ThemeToggle } from "./theme-toggle";

/** Top strip on small screens: menu button (opens the sidebar as a drawer), logo, theme. */
export function MobileHeader({ account }: { account?: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  return (
    <header className="flex h-14 items-center justify-between gap-2 border-b bg-sidebar px-2 lg:hidden">
      <div className="flex items-center gap-1">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent aria-describedby={undefined} className="flex flex-col">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <div className="flex h-14 items-center px-5">
              <Logo href="/app" />
            </div>
            <React.Suspense fallback={<SidebarNavSkeleton />}>
              <SidebarNav onNavigate={() => setOpen(false)} />
            </React.Suspense>
            {account && <div className="border-t p-3">{account}</div>}
          </SheetContent>
        </Sheet>
        <Logo href="/app" />
      </div>
      <ThemeToggle />
    </header>
  );
}

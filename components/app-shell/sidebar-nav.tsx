"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ACCOUNT_NAV, SITE_NAV, hrefFor, isActive, siteIdFromPath, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";

/** Reads the URL, so it must render inside <Suspense> (Cache Components). */
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const siteId = siteIdFromPath(pathname);
  // Keep the selected date range and comparison while moving between site pages.
  const kept = new URLSearchParams();
  for (const key of ["range", "compare"]) {
    const value = searchParams.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.toString();

  const link = (item: NavItem) => {
    const active = isActive(item, pathname);
    const Icon = item.icon;
    const href = hrefFor(item, siteId, query);
    // `/app?to=` links redirect on the server, so they need a full page load.
    const Anchor = href.startsWith("/app") ? "a" : Link;
    return (
      <li key={item.label}>
        <Anchor
          href={href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            active && "bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft hover:text-primary-soft-foreground",
          )}
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{item.label}</span>
          {item.soon && <Badge variant="outline" className="ml-auto px-1.5 text-[10px]">Soon</Badge>}
        </Anchor>
      </li>
    );
  };

  return (
    <nav aria-label="Main" className="flex flex-1 flex-col justify-between gap-6 px-3 pb-4">
      <ul className="flex flex-col gap-0.5">{SITE_NAV.map(link)}</ul>
      <ul className="flex flex-col gap-0.5">{ACCOUNT_NAV.map(link)}</ul>
    </nav>
  );
}

export function SidebarNavSkeleton() {
  return (
    <div className="flex flex-col gap-2 px-3" aria-hidden>
      {Array.from({ length: 7 }, (_, i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </div>
  );
}

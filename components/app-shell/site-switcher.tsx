"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronsUpDown, Plus } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type SiteOption = { id: string; name: string; domain: string };

function SiteAvatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary-soft text-xs font-semibold text-primary-soft-foreground">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Switches site while staying on the same page (Keywords → Keywords). */
export function SiteSwitcher({ sites, currentId }: { sites: SiteOption[]; currentId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const current = sites.find((s) => s.id === currentId) ?? sites[0];

  function select(id: string) {
    const rest = pathname.replace(/^\/sites\/[^/]+/, "");
    router.push(`/sites/${encodeURIComponent(id)}${rest || "/overview"}`);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="-ml-1 flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
        <SiteAvatar name={current.name} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold leading-tight">{current.name}</span>
          <span className="block truncate text-xs leading-tight text-muted-foreground">{current.domain}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">Switch website</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Websites</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={current.id} onValueChange={select}>
          {sites.map((s) => (
            <DropdownMenuRadioItem key={s.id} value={s.id}>
              <SiteAvatar name={s.name} />
              <span className="min-w-0">
                <span className="block truncate">{s.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{s.domain}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/onboarding">
            <Plus /> Add website
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

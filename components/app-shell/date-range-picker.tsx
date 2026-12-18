"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DEFAULT_RANGE, RANGE_PRESETS, formatDate, getPreset, parseRange, resolveRange } from "@/lib/dates";

/** Preset rows, selection marked with a check. The range lives in `?range=` so it survives reloads and sharing. */
export function DateRangePicker({ latestDataDate }: { latestDataDate: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selected = parseRange(searchParams.get("range"));
  const preset = getPreset(selected);
  const range = latestDataDate ? resolveRange(selected, latestDataDate) : null;

  function select(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (id === DEFAULT_RANGE) params.delete("range");
    else params.set("range", id);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Date range: ${preset.label}`}>
          <CalendarDays className="text-muted-foreground" />
          <span className="sm:hidden">{preset.short}</span>
          <span className="hidden sm:inline">{preset.label}</span>
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {range && (
          <>
            <DropdownMenuLabel className="tabular">
              {formatDate(range.start, { withYear: true })} – {formatDate(range.end, { withYear: true })}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuRadioGroup value={selected} onValueChange={select}>
          {RANGE_PRESETS.map((p) => (
            <DropdownMenuRadioItem key={p.id} value={p.id}>
              {p.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-xs text-muted-foreground">Ends on the latest day Google has published.</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

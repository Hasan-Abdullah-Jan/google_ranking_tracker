import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <rect x="8" y="17" width="4" height="7" rx="1.5" fill="white" opacity="0.55" />
      <rect x="14" y="13" width="4" height="11" rx="1.5" fill="white" opacity="0.8" />
      <rect x="20" y="8" width="4" height="16" rx="1.5" fill="white" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  // `/app` is a redirecting route handler, so it needs a full page load rather than a client navigation.
  const Anchor = href.startsWith("/app") ? "a" : Link;
  return (
    <Anchor href={href} className={cn("inline-flex items-center gap-2 rounded-md font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
      <LogoMark />
      <span className="text-[15px]">SimpleRank</span>
    </Anchor>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * A link that prefetches only when the visitor shows intent (hover, focus or touch), not when it scrolls
 * into view. Used for heavy routes like the demo dashboard so the landing page's first load stays light.
 */
export function IntentLink({ href, ...props }: Omit<React.ComponentProps<typeof Link>, "href" | "prefetch"> & { href: string }) {
  const router = useRouter();
  const prefetch = () => router.prefetch(href);
  return <Link href={href} prefetch={false} onMouseEnter={prefetch} onFocus={prefetch} onTouchStart={prefetch} {...props} />;
}

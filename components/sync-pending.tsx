import { RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import type { Site } from "@/lib/site-types";

/** Shown on a real site's pages until its first Search Console sync lands. */
export function SyncPending({ site }: { site: Site }) {
  return (
    <EmptyState
      icon={RefreshCw}
      title="Your first sync is on its way"
      description={
        <>
          We&apos;re importing up to 16 months of Google Search Console history for {site.domain}. Most sites are ready in a few
          minutes, and we&apos;ll keep it fresh every day after that.
        </>
      }
    />
  );
}

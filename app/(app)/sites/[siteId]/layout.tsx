import { Suspense } from "react";
import { SiteTopBar, SiteTopBarSkeleton } from "@/components/app-shell/site-top-bar";

export default function SiteLayout({ children, params }: LayoutProps<"/sites/[siteId]">) {
  return (
    <>
      <Suspense fallback={<SiteTopBarSkeleton />}>
        <SiteTopBar params={params} />
      </Suspense>
      {children}
    </>
  );
}

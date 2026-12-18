import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col items-center px-4 pb-24 pt-16 text-center sm:pt-24">
      <span className="mb-5 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">SEO monitoring without the jargon</span>
      <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
        See how Google sees your site, and exactly what to fix next.
      </h1>
      <p className="mt-5 max-w-xl text-balance text-lg text-muted-foreground">
        Connect Google Search Console and get a clear dashboard, keyword trends, a site audit, and a ranked list of
        improvements with the clicks each one is worth.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button size="lg" asChild><Link href="/signup">Start free</Link></Button>
        <Button size="lg" variant="outline" asChild>
          <Link href="/demo">See the live demo <ArrowRight /></Link>
        </Button>
      </div>
    </main>
  );
}

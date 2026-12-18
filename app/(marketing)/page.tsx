import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BarChart3, Check, GitCompareArrows, Lightbulb, LineChart, Search, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Faq } from "@/components/marketing/faq";
import { IntentLink } from "@/components/marketing/intent-link";
import { PricingTable } from "@/components/marketing/pricing-table";
import shotDark from "@/public/landing/overview-dark.webp";
import shotLight from "@/public/landing/overview-light.webp";

const PILLARS = [
  {
    icon: BarChart3,
    eyebrow: "Know",
    title: "See where you stand",
    items: [
      { text: "Clicks, impressions, CTR and position in plain English" },
      { text: "Every keyword you rank for, with daily trends" },
      { text: "Up to 16 months of history from day one" },
    ],
  },
  {
    icon: GitCompareArrows,
    eyebrow: "Compare",
    title: "Spot what changed",
    items: [
      { text: "Any period against the one before" },
      { text: "Biggest winners and losers, flagged for you" },
      { text: "Competitor tracking", soon: true },
    ],
  },
  {
    icon: Lightbulb,
    eyebrow: "Improve",
    title: "Know what to do next",
    items: [
      { text: "A ranked to-do list with the clicks each fix is worth" },
      { text: "Site audit with step-by-step fixes" },
      { text: "Visibility in AI answers", soon: true },
    ],
  },
] as const;

const STEPS = [
  { icon: Search, title: "Connect Search Console", text: "Sign in with Google and give read-only access. No code to install." },
  { icon: LineChart, title: "We import your history", text: "Up to 16 months of real Google data, refreshed every day." },
  { icon: ShieldCheck, title: "Fix what matters most", text: "Start with the opportunity worth the most clicks, then the next." },
];

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto flex max-w-3xl flex-col items-center px-4 pt-14 text-center sm:pt-20">
        <span className="mb-5 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
          SEO monitoring without the jargon
        </span>
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
          See how Google sees your site, and exactly what to fix next.
        </h1>
        <p className="mt-5 max-w-xl text-balance text-lg text-muted-foreground">
          Connect Google Search Console and get a clear dashboard, keyword trends, a site audit, and a ranked list of improvements
          with the clicks each one is worth.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" asChild>
            <Link href="/signup">Start free</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <IntentLink href="/demo">
              See the live demo <ArrowRight />
            </IntentLink>
          </Button>
        </div>
        <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {["Free forever for 1 site", "Read-only Google access", "No card needed"].map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <Check className="size-4 text-good" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Product preview" className="mx-auto mt-14 max-w-6xl px-4">
        <IntentLink
          href="/demo"
          className="group block overflow-hidden rounded-xl border bg-card p-1.5 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.25)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Image
            src={shotLight}
            alt="The SimpleRank overview: clicks, impressions, CTR and position cards, and a 28-day trend chart compared with the previous period."
            sizes="(min-width: 1152px) 1140px, 100vw"
            className="rounded-lg dark:hidden"
            placeholder="blur"
            // The largest element on first load: preload it (a small cost for dark-mode visitors, who never see it).
            preload
          />
          <Image src={shotDark} alt="" aria-hidden sizes="(min-width: 1152px) 1140px, 100vw" className="hidden rounded-lg dark:block" placeholder="blur" />
          <span className="sr-only">Open the live demo dashboard</span>
        </IntentLink>
        <p className="mt-3 text-center text-xs text-muted-foreground">Demo dashboard with sample data for a fictional tea shop.</p>
      </section>

      <section aria-labelledby="pillars-title" className="mx-auto mt-24 max-w-6xl px-4">
        <h2 id="pillars-title" className="mx-auto max-w-2xl text-balance text-center text-2xl font-semibold tracking-tight sm:text-3xl">
          Everything you need to grow from Google, nothing you don&apos;t
        </h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {PILLARS.map(({ icon: Icon, eyebrow, title, items }) => (
            <div key={eyebrow} className="rounded-xl border bg-card p-6">
              <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                <Icon className="size-5" aria-hidden />
              </span>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-primary">{eyebrow}</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight">{title}</h3>
              <ul className="mt-4 flex flex-col gap-2.5 text-sm">
                {items.map((item) => (
                  <li key={item.text} className="flex items-start gap-2">
                    {"soon" in item ? (
                      <Sparkles className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    ) : (
                      <Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />
                    )}
                    <span className={"soon" in item ? "text-muted-foreground" : undefined}>
                      {item.text}
                      {"soon" in item && (
                        <Badge variant="outline" className="ml-2 align-middle text-[10px]">
                          Coming soon
                        </Badge>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="how-title" className="mx-auto mt-24 max-w-6xl px-4">
        <h2 id="how-title" className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
          Up and running in two minutes
        </h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex gap-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <div>
                <h3 className="flex items-center gap-2 font-semibold tracking-tight">
                  {title}
                  <Icon className="size-4 text-muted-foreground" aria-hidden />
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="pricing" aria-labelledby="pricing-title" className="mx-auto mt-24 max-w-6xl scroll-mt-20 px-4">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="pricing-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Simple pricing. Start free.
          </h2>
          <p className="mt-3 text-muted-foreground">One website free, forever. Upgrade when you want more.</p>
        </div>
        <div className="mt-10">
          <PricingTable />
        </div>
      </section>

      <div className="mx-auto mt-24 max-w-3xl px-4">
        <Faq />
      </div>

      <section className="mx-auto my-24 max-w-6xl px-4">
        <div className="flex flex-col items-center rounded-2xl bg-primary px-6 py-14 text-center text-primary-foreground">
          <h2 className="max-w-xl text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
            Find out what Google thinks of your site today
          </h2>
          <p className="mt-3 max-w-lg text-balance opacity-90">It&apos;s free for one website, and setup takes about two minutes.</p>
          <Button size="lg" variant="outline" className="mt-7 border-transparent bg-white text-primary hover:bg-white/90" asChild>
            <Link href="/signup">Start free</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}

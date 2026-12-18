import { PricingTable } from "@/components/marketing/pricing-table";
import { Faq } from "@/components/marketing/faq";

export const metadata = {
  title: "Pricing",
  description: "Start free with one website. Upgrade for more keywords, longer history, weekly reports and more sites.",
};

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:pt-16">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">Simple pricing. Start free.</h1>
        <p className="mt-4 text-balance text-muted-foreground">
          Every plan reads your real Google Search Console data. No card needed to start, and you can cancel any time.
        </p>
      </div>
      <div className="mt-12">
        <PricingTable headingLevel="h2" />
      </div>
      <div className="mx-auto mt-20 max-w-3xl">
        <Faq />
      </div>
    </main>
  );
}
